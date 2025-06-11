
import { db } from '@/lib/firebase';
import { collection, addDoc, serverTimestamp, query, where, getDocs, doc, updateDoc, deleteDoc, Timestamp, writeBatch, getDoc } from 'firebase/firestore';

export interface BlogData {
  userId: string;
  title: string;
  contentHtml: string;
  metaTitle: string;
  metaDescription: string;
  writerName: string;
  workspaceId?: string; // Optional: To associate blog with a workspace
  reviewStatus?: 'draft' | 'inReview' | 'approved' | 'rejected'; // For review workflow
  reviewerId?: string;
  reviewComments?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface BlogDocument extends BlogData {
  id: string;
}

export interface Workspace {
  id: string;
  name: string;
  ownerId: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface WorkspaceMember {
  id: string; // document id from workspaceMembers collection
  workspaceId: string;
  userId: string;
  email: string; // Denormalized for display, useful for pending invites
  role: 'owner' | 'editor' | 'reviewer';
  status: 'pending' | 'active';
  joinedAt?: Timestamp;
}


// Function to save a new blog post
export const saveBlogPost = async (
  userId: string,
  title: string,
  contentHtml: string,
  metaTitle: string,
  metaDescription: string,
  writerName: string,
  workspaceId?: string // Optional workspace ID
): Promise<string> => {
  try {
    const docRef = await addDoc(collection(db, 'blogs'), {
      userId,
      title,
      contentHtml,
      metaTitle,
      metaDescription,
      writerName,
      workspaceId: workspaceId || null, // Store null if not provided
      reviewStatus: workspaceId ? 'draft' : null, // Initial status if in workspace
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    console.error('Error saving blog post: ', error);
    throw new Error('Could not save blog post.');
  }
};

// Function to get all blog posts for a user (personal blogs, not workspace blogs yet)
export const getUserBlogs = async (userId: string): Promise<BlogDocument[]> => {
  try {
    const blogsCollection = collection(db, 'blogs');
    // Fetch blogs where userId matches and workspaceId is not set (or null)
    const q = query(blogsCollection, where('userId', '==', userId), where('workspaceId', '==', null));
    const querySnapshot = await getDocs(q);
    const blogs: BlogDocument[] = [];
    querySnapshot.forEach((doc) => {
      blogs.push({ id: doc.id, ...doc.data() } as BlogDocument);
    });
    return blogs.sort((a, b) => {
      const timeA = a.createdAt instanceof Timestamp ? a.createdAt.seconds : 0;
      const timeB = b.createdAt instanceof Timestamp ? b.createdAt.seconds : 0;
      return timeB - timeA;
    });
  } catch (error) {
    console.error('Error fetching user blogs: ', error);
    throw new Error('Could not fetch user blogs.');
  }
};

// Function to get a single blog post by its ID
export const getBlogById = async (blogId: string): Promise<BlogDocument | null> => {
  try {
    const docRef = doc(db, 'blogs', blogId);
    const blogSnap = await getDoc(docRef);

    if (blogSnap.exists()) {
        return { id: blogSnap.id, ...blogSnap.data() } as BlogDocument;
    } else {
        console.log('No such document with ID:', blogId);
        return null;
    }
  } catch (error) {
    console.error('Error fetching blog by ID: ', error);
    throw new Error('Could not fetch blog post.');
  }
};


// Function to update an existing blog post
export const updateBlogPost = async (
  blogId: string,
  title: string,
  contentHtml: string,
  metaTitle: string,
  metaDescription: string
): Promise<void> => {
  try {
    const blogRef = doc(db, 'blogs', blogId);
    await updateDoc(blogRef, {
      title,
      contentHtml,
      metaTitle,
      metaDescription,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.error('Error updating blog post: ', error);
    throw new Error('Could not update blog post.');
  }
};

// Function to delete a blog post
export const deleteBlogPost = async (blogId: string): Promise<void> => {
  try {
    const blogRef = doc(db, 'blogs', blogId);
    await deleteDoc(blogRef);
  } catch (error) {
    console.error('Error deleting blog post: ', error);
    throw new Error('Could not delete blog post.');
  }
};

// --- Workspace Functions ---

// Function to create a new workspace
export const createWorkspace = async (userId: string, userEmail: string, workspaceName: string): Promise<string> => {
  if (!userId || !userEmail) {
    throw new Error("User ID and Email are required to create a workspace.");
  }
  const batch = writeBatch(db);

  // 1. Create Workspace document
  const workspaceRef = doc(collection(db, 'workspaces'));
  batch.set(workspaceRef, {
    name: workspaceName,
    ownerId: userId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 2. Create WorkspaceMember document for the owner
  const memberRef = doc(collection(db, 'workspaceMembers'));
  batch.set(memberRef, {
    workspaceId: workspaceRef.id,
    userId: userId,
    email: userEmail, // Store the owner's email
    role: 'owner',
    status: 'active',
    joinedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return workspaceRef.id;
  } catch (error) {
    console.error('Error creating workspace: ', error);
    throw new Error('Could not create workspace.');
  }
};

// Function to get all workspaces a user is a member of
export const getUserWorkspaces = async (userId: string): Promise<Workspace[]> => {
  try {
    const membersCollection = collection(db, 'workspaceMembers');
    const memberQuery = query(membersCollection, where('userId', '==', userId), where('status', '==', 'active'));
    const memberSnapshots = await getDocs(memberQuery);

    if (memberSnapshots.empty) {
      return [];
    }

    const workspaceIds = memberSnapshots.docs.map(doc => doc.data().workspaceId);
    
    // Firestore 'in' query supports up to 30 elements in the array by default with recent changes.
    // For more, batching would be needed, but for typical user workspace counts, this should be fine.
    if (workspaceIds.length === 0) return [];

    const workspacesCollection = collection(db, 'workspaces');
    // Fetch workspace documents where the document ID is in the workspaceIds list
    // This requires using FieldPath.documentId()
    const { documentId } = require('firebase/firestore'); // Ensure this import is available
    const workspaceQuery = query(workspacesCollection, where(documentId(), 'in', workspaceIds));
    
    const workspaceSnapshots = await getDocs(workspaceQuery);
    const workspaces: Workspace[] = [];
    workspaceSnapshots.forEach((doc) => {
      workspaces.push({ id: doc.id, ...doc.data() } as Workspace);
    });
    
    return workspaces.sort((a,b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0) );

  } catch (error) {
    console.error('Error fetching user workspaces: ', error);
    // Cast error to any to access code property, or check its type
    const typedError = error as any;
    if (typedError.code === 'failed-precondition' && typedError.message.includes('The query requires an index')) {
         throw new Error('Could not fetch user workspaces. Firestore index required. Please check Firestore console for index creation link.');
    }
    throw new Error('Could not fetch user workspaces.');
  }
};


// Function to get a single workspace by ID (ensure user has access)
export const getWorkspaceByIdForUser = async (workspaceId: string, userId: string): Promise<Workspace | null> => {
  try {
    // First, verify the user is a member of this workspace
    const membersCollection = collection(db, 'workspaceMembers');
    const memberQuery = query(
      membersCollection,
      where('workspaceId', '==', workspaceId),
      where('userId', '==', userId),
      where('status', '==', 'active')
    );
    const memberSnapshot = await getDocs(memberQuery);

    if (memberSnapshot.empty) {
      console.warn(`User ${userId} is not an active member of workspace ${workspaceId} or workspace does not exist.`);
      return null; // User is not a member or workspace doesn't exist for them
    }

    // If user is a member, fetch the workspace details
    const workspaceRef = doc(db, 'workspaces', workspaceId);
    const workspaceSnap = await getDoc(workspaceRef);

    if (workspaceSnap.exists()) {
      return { id: workspaceSnap.id, ...workspaceSnap.data() } as Workspace;
    } else {
      console.warn(`Workspace ${workspaceId} not found, though user ${userId} has a membership record.`);
      return null; // Should ideally not happen if membership exists
    }
  } catch (error) {
    console.error(`Error fetching workspace ${workspaceId} for user ${userId}: `, error);
    throw new Error('Could not fetch workspace details.');
  }
};
