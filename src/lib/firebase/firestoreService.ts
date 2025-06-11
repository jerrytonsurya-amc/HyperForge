
import { db } from '@/lib/firebase';
import { collection, addDoc, serverTimestamp, query, where, getDocs, doc, updateDoc, deleteDoc, Timestamp, writeBatch, getDoc, FieldPath } from 'firebase/firestore';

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
  email: string; 
  role: 'owner' | 'editor' | 'reviewer' | 'member'; // Added 'member' role
  status: 'pending' | 'active'; // 'pending' can be for email invites not yet accepted
  joinedAt?: Timestamp;
}

export interface WorkspaceInvitation {
  id: string; // Firestore document ID
  workspaceId: string;
  token: string; // Unique invitation token (should be cryptographically secure in production)
  createdBy: string; // userId of the owner who created the invite
  createdAt: Timestamp;
  status: 'pending' | 'accepted' | 'expired'; // Status of the invitation
  acceptedByUserId?: string; // userId of the user who accepted
  acceptedAt?: Timestamp;
  // email?: string; // Optional: if invites are targeted to specific emails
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
      workspaceId: workspaceId || null, 
      reviewStatus: workspaceId ? 'draft' : null, 
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    console.error('Error saving blog post: ', error);
    throw new Error('Could not save blog post.');
  }
};

// Function to get all blog posts for a user (personal blogs)
export const getUserBlogs = async (userId: string): Promise<BlogDocument[]> => {
  try {
    const blogsCollection = collection(db, 'blogs');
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

export const createWorkspace = async (userId: string, userEmail: string, workspaceName: string): Promise<string> => {
  if (!userId || !userEmail) {
    throw new Error("User ID and Email are required to create a workspace.");
  }
  const batch = writeBatch(db);
  const workspaceRef = doc(collection(db, 'workspaces'));
  batch.set(workspaceRef, {
    name: workspaceName,
    ownerId: userId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  const memberRef = doc(collection(db, 'workspaceMembers'));
  batch.set(memberRef, {
    workspaceId: workspaceRef.id,
    userId: userId,
    email: userEmail, 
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

export const getUserWorkspaces = async (userId: string): Promise<Workspace[]> => {
  try {
    const membersCollection = collection(db, 'workspaceMembers');
    const memberQuery = query(membersCollection, where('userId', '==', userId), where('status', '==', 'active'));
    const memberSnapshots = await getDocs(memberQuery);

    if (memberSnapshots.empty) {
      return [];
    }
    const workspaceIds = memberSnapshots.docs.map(memberDoc => memberDoc.data().workspaceId as string).filter(id => !!id);
    if (workspaceIds.length === 0) {
      return [];
    }
    
    // Fetch each workspace document individually
    const workspacePromises = workspaceIds.map(id => getDoc(doc(db, 'workspaces', id)));
    const workspaceDocSnapshots = await Promise.all(workspacePromises);

    const workspaces: Workspace[] = workspaceDocSnapshots
      .filter(snapshot => snapshot.exists())
      .map(snapshot => ({ id: snapshot.id, ...snapshot.data() } as Workspace));
    
    return workspaces.sort((a,b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0) );
  } catch (error) {
    console.error('Error fetching user workspaces: ', error);
    const typedError = error as any;
    if (typedError.code === 'failed-precondition' && typedError.message.includes('The query requires an index')) {
         throw new Error('Could not fetch user workspaces. Firestore index required. Please check Firestore console for index creation link.');
    }
    throw new Error('Could not fetch user workspaces.');
  }
};

export const getWorkspaceByIdForUser = async (workspaceId: string, userId: string): Promise<Workspace | null> => {
  try {
    const membersCollection = collection(db, 'workspaceMembers');
    const memberQuery = query(
      membersCollection,
      where('workspaceId', '==', workspaceId),
      where('userId', '==', userId),
      where('status', '==', 'active')
    );
    const memberSnapshot = await getDocs(memberQuery);
    if (memberSnapshot.empty) {
      return null; 
    }
    const workspaceRef = doc(db, 'workspaces', workspaceId);
    const workspaceSnap = await getDoc(workspaceRef);
    if (workspaceSnap.exists()) {
      return { id: workspaceSnap.id, ...workspaceSnap.data() } as Workspace;
    } else {
      return null; 
    }
  } catch (error) {
    console.error(`Error fetching workspace ${workspaceId} for user ${userId}: `, error);
    throw new Error('Could not fetch workspace details.');
  }
};

// --- Workspace Invitation Functions ---

/**
 * Processes an invitation token, adds the user to the workspace, and updates the invitation status.
 * This function is called after a new user signs up with an inviteToken.
 */
export const processInviteAndAddMember = async (
  newUserId: string,
  newUserEmail: string,
  token: string,
  defaultRole: WorkspaceMember['role'] = 'member' // Default role for invited user
): Promise<{ workspaceId: string; workspaceName: string } | null> => {
  const invitationsRef = collection(db, 'workspaceInvitations');
  const q = query(invitationsRef, where('token', '==', token), where('status', '==', 'pending'));
  const inviteSnapshots = await getDocs(q);

  if (inviteSnapshots.empty) {
    console.warn(`No pending invitation found for token: ${token}`);
    return null; // Token invalid or already used/expired
  }

  const inviteDoc = inviteSnapshots.docs[0]; // Should be unique
  const invitation = { id: inviteDoc.id, ...inviteDoc.data() } as WorkspaceInvitation;

  // Optional: Check for expiration if 'expiresAt' field is used in WorkspaceInvitation
  // if (invitation.expiresAt && invitation.expiresAt.toMillis() < Date.now()) {
  //   console.warn(`Invitation token ${token} has expired.`);
  //   // Optionally update status to 'expired' here
  //   await updateDoc(doc(db, 'workspaceInvitations', invitation.id), { status: 'expired' });
  //   return null;
  // }

  const workspaceId = invitation.workspaceId;

  // Check if user is already a member (should ideally not happen if token is single-use)
  const membersCollection = collection(db, 'workspaceMembers');
  const existingMemberQuery = query(membersCollection, where('workspaceId', '==', workspaceId), where('userId', '==', newUserId));
  const existingMemberSnap = await getDocs(existingMemberQuery);
  if (!existingMemberSnap.empty) {
    console.warn(`User ${newUserId} is already a member of workspace ${workspaceId}.`);
    // Still mark invitation as accepted if it was pending for this user.
     await updateDoc(doc(db, 'workspaceInvitations', invitation.id), {
      status: 'accepted',
      acceptedByUserId: newUserId,
      acceptedAt: serverTimestamp(),
    });
    const workspaceData = await getDoc(doc(db, 'workspaces', workspaceId));
    return workspaceData.exists() ? { workspaceId, workspaceName: workspaceData.data()?.name || 'Unnamed Workspace' } : null;
  }

  const batch = writeBatch(db);

  // 1. Add user to workspaceMembers
  const newMemberRef = doc(collection(db, 'workspaceMembers'));
  batch.set(newMemberRef, {
    workspaceId: workspaceId,
    userId: newUserId,
    email: newUserEmail,
    role: defaultRole,
    status: 'active',
    joinedAt: serverTimestamp(),
  });

  // 2. Update invitation status to 'accepted'
  const inviteRef = doc(db, 'workspaceInvitations', invitation.id);
  batch.update(inviteRef, {
    status: 'accepted',
    acceptedByUserId: newUserId,
    acceptedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    const workspaceData = await getDoc(doc(db, 'workspaces', workspaceId));
    if (workspaceData.exists()) {
      return { workspaceId, workspaceName: workspaceData.data()?.name || 'Unnamed Workspace' };
    }
    return null;
  } catch (error) {
    console.error('Error processing invitation and adding member:', error);
    throw new Error('Failed to add user to workspace via invitation.');
  }
};

// Placeholder for generating an invite token (to be called by workspace owner UI later)
// For now, this is NOT CALLED by the current changes but is here for completeness.
export const generateWorkspaceInvitationToken = async (workspaceId: string, ownerId: string): Promise<string> => {
  const token = `dummytoken_${workspaceId}_${Date.now()}`; // Replace with secure token generation
  await addDoc(collection(db, 'workspaceInvitations'), {
    workspaceId,
    token,
    createdBy: ownerId,
    createdAt: serverTimestamp(),
    status: 'pending',
  });
  return token;
};
