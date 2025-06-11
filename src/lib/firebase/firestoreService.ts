
import { db } from '@/lib/firebase';
import { collection, addDoc, serverTimestamp, query, where, getDocs, doc, updateDoc, deleteDoc, Timestamp } from 'firebase/firestore';

export interface BlogData {
  userId: string;
  title: string;
  contentHtml: string;
  metaTitle: string;
  metaDescription: string;
  writerName: string;
  createdAt: Timestamp; // Firestore serverTimestamp resolved
  updatedAt: Timestamp; // Firestore serverTimestamp resolved
}

export interface BlogDocument extends BlogData {
  id: string;
}

// Function to save a new blog post
export const saveBlogPost = async (
  userId: string,
  title: string,
  contentHtml: string,
  metaTitle: string,
  metaDescription: string,
  writerName: string
): Promise<string> => {
  try {
    const docRef = await addDoc(collection(db, 'blogs'), {
      userId,
      title,
      contentHtml,
      metaTitle,
      metaDescription,
      writerName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    console.error('Error saving blog post: ', error);
    throw new Error('Could not save blog post.');
  }
};

// Function to get all blog posts for a user
export const getUserBlogs = async (userId: string): Promise<BlogDocument[]> => {
  try {
    const blogsCollection = collection(db, 'blogs');
    const q = query(blogsCollection, where('userId', '==', userId));
    const querySnapshot = await getDocs(q);
    const blogs: BlogDocument[] = [];
    querySnapshot.forEach((doc) => {
      blogs.push({ id: doc.id, ...doc.data() } as BlogDocument);
    });
    // Ensure createdAt is treated as Timestamp for correct sorting
    return blogs.sort((a, b) => {
      const timeA = a.createdAt instanceof Timestamp ? a.createdAt.seconds : 0;
      const timeB = b.createdAt instanceof Timestamp ? b.createdAt.seconds : 0;
      return timeB - timeA; // Sort by newest first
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
    // Firestore's getDoc is designed for single document retrieval by ID directly.
    // The previous implementation using getDocs with a where clause on '__name__' is less efficient.
    const docSnap = await getDocs(query(collection(db, 'blogs'), where('__name__', '==', blogId)));

    if (!docSnap.empty) {
        const blogDoc = docSnap.docs[0];
        return { id: blogDoc.id, ...blogDoc.data() } as BlogDocument;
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
