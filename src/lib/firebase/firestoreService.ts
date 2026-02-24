

import { db } from '@/lib/firebase';
import { collection, addDoc, serverTimestamp, query, where, getDocs, doc, updateDoc, deleteDoc, Timestamp, writeBatch, getDoc, FieldPath, documentId, type FieldValue, arrayUnion, arrayRemove, limit } from 'firebase/firestore';

export interface GscReportRow {
  page: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

export interface Ga4Property {
  property: string;
  displayName: string;
}

export interface Ga4LocationReportRow {
  country: string;
  sessions: string;
}

export interface Ga4ConnectionDetails {
  refreshToken: string;
  properties: Ga4Property[];
  initialTotalSessions?: number;
  initialTotalLeads?: number;
  initialPropertyId?: string;
  initialTotalRevenue?: number;
}

export interface Comment {
  id: string;
  quote: string;
  text: string;
  authorId: string;
  authorName: string;
  createdAt: Timestamp;
}

export interface BlogData {
  userId: string;
  title: string;
  contentHtml: string;
  metaTitle: string;
  metaDescription: string;
  writerName: string;
  tone?: string;
  authenticityScore?: number | null;
  seoScore?: number | null;
  informationGainScore?: number | null;
  readinessScore?: number | null;
  workspaceId?: string | null;
  reviewStatus?: 'brief' | 'draft' | 'inReview' | 'approved' | 'rejected' | null;
  reviewerId?: string | null;
  reviewerName?: string | null;
  comments?: Comment[];
  complianceStatus?: 'pending' | 'compliant' | 'nonCompliant' | 'needsManualReview' | 'published' | null;
  complianceCheckedBy?: string | null;
  complianceOfficerName?: string | null;
  complianceCheckedAt?: Timestamp | null;
  complianceNotes?: string | null;
  complianceRejectionReason?: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  publishedAt?: Timestamp | null;
  publishedBy?: string | null;
  blogUrl?: string | null;
  primaryKeyword?: string;
  secondaryKeyword?: string;
  targetWordCount?: number;
  blogStructure?: string;
  briefId?: string | null;
  dueDate?: Timestamp;
}

export interface BlogDocument extends BlogData {
  id: string;
}

export interface Workspace {
  id:string;
  name: string;
  ownerId: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type WorkspaceMemberRole = 'owner' | 'admin' | 'editor' | 'reviewer' | 'compliance' | 'member' | 'writer';

export interface WorkspaceMember {
  id: string;
  workspaceId: string;
  userId: string;
  email: string;
  role: WorkspaceMemberRole;
  status: 'pending' | 'active';
  joinedAt?: Timestamp;
}

export interface WorkspaceInvitation {
  id: string;
  workspaceId: string;
  token: string;
  createdBy: string; // ownerId of the workspace
  roleToAssign: WorkspaceMemberRole; // The role to assign upon accepting the invite
  createdAt: Timestamp;
  status: 'pending' | 'accepted' | 'expired' | 'failed_processing' | 'active_permanent';
  acceptedByUserId?: string;
  acceptedAt?: Timestamp;
}

export interface ProcessInviteResult {
  workspaceId: string;
  workspaceName: string;
  assignedRole: WorkspaceMemberRole;
  status: 'newly_joined' | 'already_active_member' | 'reactivated_member';
}

export interface HumanizationLog {
  id?: string;
  blogId: string;
  userId: string;
  userName: string;
  humanizedAt: FieldValue;
  humanizationLevel: number;
  scoreBefore: number | null;
  scoreAfter: number | null;
}

export interface KnowledgeBase {
  userId: string;
  workspaceId: string;
  title: string;
  contentHtml: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface KnowledgeBaseDocument extends KnowledgeBase {
  id: string;
}

export interface ContentResearch {
  id?: string;
  userId: string;
  sourceUrl: string;
  scrapedHtml: string;
  createdAt: Timestamp;
}

export interface GscConnectionDetails {
  refreshToken: string;
  sites: string[];
  initialReportSite?: string;
  initialTotalClicks?: number;
  initialTotalImpressions?: number;
}

export interface Requirement {
  count: number;
  startDate: Timestamp;
  endDate: Timestamp;
  authorId: string;
  workspaceId?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface RequirementDocument extends Requirement {
  id: string;
}


// Function to save a new blog post (personal initially)
export const saveBlogPost = async (
  userId: string,
  title: string,
  contentHtml: string,
  metaTitle: string,
  metaDescription: string,
  writerName: string,
  tone?: string,
  authenticityScore?: number | null,
  seoScore?: number | null,
  informationGainScore?: number | null,
  readinessScore?: number | null,
  briefId?: string | null
): Promise<string> => {
  try {
    const docData: Omit<BlogData, 'createdAt' | 'updatedAt'> & { createdAt: FieldValue; updatedAt: FieldValue } = {
      userId,
      title,
      contentHtml,
      metaTitle,
      metaDescription,
      writerName,
      tone: tone || undefined,
      authenticityScore: authenticityScore ?? null,
      seoScore: seoScore ?? null,
      informationGainScore: informationGainScore ?? null,
      readinessScore: readinessScore ?? null,
      workspaceId: null,
      reviewStatus: 'draft',
      comments: [],
      complianceStatus: 'pending',
      briefId: briefId || null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    
    const docRef = await addDoc(collection(db, 'blogs'), docData);
    
    if (briefId) {
      const briefRef = doc(db, 'blogs', briefId);
      await updateDoc(briefRef, { reviewStatus: 'inReview' });
    }

    return docRef.id;
  } catch (error) {
    console.error('Error saving blog post: ', error);
    throw new Error('Could not save blog post.');
  }
};

export const createBlogBrief = async (
  workspaceId: string,
  userId: string,
  writerName: string,
  briefData: {
    title: string;
    primaryKeyword: string;
    secondaryKeyword: string;
    targetWordCount: number;
    blogStructure?: string;
    dueDate: Date;
  }
): Promise<string> => {
  try {
    const docRef = await addDoc(collection(db, 'blogs'), {
      userId,
      writerName,
      workspaceId,
      title: briefData.title,
      primaryKeyword: briefData.primaryKeyword,
      secondaryKeyword: briefData.secondaryKeyword,
      targetWordCount: briefData.targetWordCount,
      blogStructure: briefData.blogStructure || '',
      dueDate: Timestamp.fromDate(briefData.dueDate),
      contentHtml: '', // Start with empty content
      metaTitle: '',
      metaDescription: '',
      reviewStatus: 'brief', // New status
      createdAt: serverTimestamp() as Timestamp,
      updatedAt: serverTimestamp() as Timestamp,
    });
    return docRef.id;
  } catch (error) {
    console.error('Error creating blog brief: ', error);
    throw new Error('Could not create blog brief.');
  }
};

export const assignBriefToWriter = async (blogId: string, newUserId: string, newWriterName: string): Promise<void> => {
  const blogRef = doc(db, 'blogs', blogId);
  try {
    const blogSnap = await getDoc(blogRef);
    if (!blogSnap.exists() || blogSnap.data()?.reviewStatus !== 'brief') {
      throw new Error("Blog brief not found or it is not a brief.");
    }

    const workspaceId = blogSnap.data()?.workspaceId;
    if (!workspaceId) {
        throw new Error("Brief is not associated with any workspace.");
    }
    const memberQuery = query(
      collection(db, 'workspaceMembers'),
      where('workspaceId', '==', workspaceId),
      where('userId', '==', newUserId),
      where('status', '==', 'active')
    );
    const memberSnap = await getDocs(memberQuery);
    if (memberSnap.empty) {
      throw new Error("The selected user is not an active member of this workspace.");
    }

    await updateDoc(blogRef, {
      userId: newUserId,
      writerName: newWriterName,
      updatedAt: serverTimestamp() as Timestamp,
    });
  } catch (error) {
    console.error(`Error assigning brief ${blogId} to user ${newUserId}: `, error);
    if (error instanceof Error) throw error;
    throw new Error('Could not assign the brief to the writer.');
  }
};


// Function to assign a blog to a workspace for review
export const assignBlogToWorkspace = async (blogId: string, workspaceId: string, userId: string): Promise<void> => {
  const blogRef = doc(db, 'blogs', blogId);
  try {
    const blogSnap = await getDoc(blogRef);
    if (!blogSnap.exists() || blogSnap.data()?.userId !== userId) {
      throw new Error("Blog not found or user is not the owner.");
    }

    const memberQuery = query(
      collection(db, 'workspaceMembers'),
      where('workspaceId', '==', workspaceId),
      where('userId', '==', userId),
      where('status', '==', 'active')
    );
    const memberSnap = await getDocs(memberQuery);
    if (memberSnap.empty) {
      throw new Error("User is not an active member of the selected workspace.");
    }

    await updateDoc(blogRef, {
      workspaceId: workspaceId,
      reviewStatus: 'inReview', // Set to inReview when first sent to workspace
      reviewerId: null,
      reviewerName: null,
      updatedAt: serverTimestamp() as Timestamp,
    });
  } catch (error) {
    console.error(`Error assigning blog ${blogId} to workspace ${workspaceId}: `, error);
    if (error instanceof Error) throw error;
    throw new Error('Could not assign blog to workspace.');
  }
};


// Function to get ALL blog posts for a user
export const getUserBlogs = async (userId: string): Promise<BlogDocument[]> => {
  try {
    const blogsCollection = collection(db, 'blogs');
    const q = query(blogsCollection, where('userId', '==', userId));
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

// Function to get all blogs assigned to a specific workspace
export const getWorkspaceBlogs = async (workspaceId: string): Promise<BlogDocument[]> => {
  try {
    const blogsCollection = collection(db, 'blogs');
    const q = query(blogsCollection, where('workspaceId', '==', workspaceId));
    const querySnapshot = await getDocs(q);
    const blogs: BlogDocument[] = [];
    querySnapshot.forEach((doc) => {
      blogs.push({ id: doc.id, ...doc.data() } as BlogDocument);
    });
    return blogs.sort((a, b) => {
      const timeA = (a.updatedAt instanceof Timestamp ? a.updatedAt.seconds : (a.createdAt instanceof Timestamp ? a.createdAt.seconds : 0)) ?? 0;
      const timeB = (b.updatedAt instanceof Timestamp ? b.updatedAt.seconds : (b.createdAt instanceof Timestamp ? b.createdAt.seconds : 0)) ?? 0;
      return timeB - timeA;
    });
  } catch (error) {
    console.error(`Error fetching blogs for workspace ${workspaceId}: `, error);
    throw new Error('Could not fetch workspace blogs.');
  }
};

// Function to get all blogs relevant to the compliance pipeline FOR A SPECIFIC WORKSPACE
export const getBlogsForCompliancePipeline = async (workspaceId: string): Promise<BlogDocument[]> => {
  if (!workspaceId) {
    return [];
  }
  try {
    const blogsCollection = collection(db, 'blogs');

    const q1 = query(blogsCollection, where('workspaceId', '==', workspaceId), where('reviewStatus', '==', 'approved'));
    const q2 = query(blogsCollection, where('workspaceId', '==', workspaceId), where('complianceStatus', '==', 'compliant'));
    const q3 = query(blogsCollection, where('workspaceId', '==', workspaceId), where('complianceStatus', '==', 'nonCompliant'));
    const q4 = query(blogsCollection, where('workspaceId', '==', workspaceId), where('complianceStatus', '==', 'published'));

    const [snapshot1, snapshot2, snapshot3, snapshot4] = await Promise.all([
      getDocs(q1),
      getDocs(q2),
      getDocs(q3),
      getDocs(q4),
    ]);

    const blogMap = new Map<string, BlogDocument>();

    const processSnapshot = (snapshot: typeof snapshot1) => {
      snapshot.forEach((doc) => {
        blogMap.set(doc.id, { id: doc.id, ...doc.data() } as BlogDocument);
      });
    };

    processSnapshot(snapshot1);
    processSnapshot(snapshot2);
    processSnapshot(snapshot3);
    processSnapshot(snapshot4);

    const blogs = Array.from(blogMap.values());

    return blogs.sort((a, b) => {
      const timeA = (a.updatedAt instanceof Timestamp ? a.updatedAt.seconds : (a.createdAt instanceof Timestamp ? a.createdAt.seconds : 0)) ?? 0;
      const timeB = (b.updatedAt instanceof Timestamp ? b.updatedAt.seconds : (b.createdAt instanceof Timestamp ? b.createdAt.seconds : 0)) ?? 0;
      return timeB - timeA;
    });
  } catch (error) {
    console.error(`Error fetching blogs for compliance pipeline for workspace ${workspaceId}: `, error);
    throw new Error('Could not fetch blogs for compliance.');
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
        return null;
    }
  } catch (error) {
    console.error('Error fetching blog by ID: ', error);
    throw new Error('Could not fetch blog post.');
  }
};


// Function to update an existing blog post's content
export const updateBlogPostContent = async (
  blogId: string,
  title: string,
  contentHtml: string,
  metaTitle: string,
  metaDescription: string,
  authenticityScore?: number | null,
  reviewStatus?: BlogDocument['reviewStatus']
): Promise<void> => {
  try {
    const blogRef = doc(db, 'blogs', blogId);
    const dataToUpdate: any = {
      title,
      contentHtml,
      metaTitle,
      metaDescription,
      authenticityScore: authenticityScore ?? null,
      updatedAt: serverTimestamp() as Timestamp,
    };
    if (reviewStatus) {
      dataToUpdate.reviewStatus = reviewStatus;
    }
    await updateDoc(blogRef, dataToUpdate);
  } catch (error) {
    console.error('Error updating blog post content: ', error);
    throw new Error('Could not update blog post content.');
  }
};

// Function to update a blog's review status (typically by workspace members)
export const updateBlogReviewStatus = async (
  blogId: string,
  newStatus: BlogDocument['reviewStatus'],
  reviewerId: string,
  reviewerName: string,
  workspaceId: string
): Promise<void> => {
  try {
    const blogRef = doc(db, 'blogs', blogId);
    const updateData: Partial<BlogData> = {
      reviewStatus: newStatus,
      reviewerId: reviewerId,
      reviewerName: reviewerName,
      updatedAt: serverTimestamp() as Timestamp,
    };

    if (newStatus === 'approved') {
        updateData.complianceStatus = 'pending';
        updateData.complianceCheckedBy = null;
        updateData.complianceOfficerName = null;
        updateData.complianceCheckedAt = null;
        updateData.complianceNotes = null;
        updateData.complianceRejectionReason = null;
    }

    await updateDoc(blogRef, updateData as Record<string, any>);
  } catch (error) {
    console.error(`Error updating review status for blog ${blogId} to ${newStatus}: `, error);
    throw new Error('Could not update blog review status.');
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

// --- Blog Comment Functions ---
export const addBlogComment = async (blogId: string, userId: string, userName: string, quote: string, text: string): Promise<Comment> => {
  const blogRef = doc(db, 'blogs', blogId);
  const newComment: Comment = {
    id: doc(collection(db, 'temp')).id, // Generate a unique ID on the client/server
    authorId: userId,
    authorName: userName,
    quote,
    text,
    createdAt: Timestamp.now(),
  };

  try {
    await updateDoc(blogRef, {
      comments: arrayUnion(newComment)
    });
    return newComment;
  } catch (error) {
    console.error('Error adding comment: ', error);
    throw new Error('Could not add comment.');
  }
};

export const deleteBlogComment = async (blogId: string, commentToDelete: Comment): Promise<void> => {
  const blogRef = doc(db, 'blogs', blogId);
  try {
    await updateDoc(blogRef, {
      comments: arrayRemove(commentToDelete)
    });
  } catch (error) {
    console.error('Error deleting comment: ', error);
    throw new Error('Could not delete comment.');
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
    createdAt: serverTimestamp() as Timestamp,
    updatedAt: serverTimestamp() as Timestamp,
  });
  const memberRef = doc(collection(db, 'workspaceMembers'));
  batch.set(memberRef, {
    workspaceId: workspaceRef.id,
    userId: userId,
    email: userEmail,
    role: 'owner',
    status: 'active',
    joinedAt: serverTimestamp() as Timestamp,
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

    if (workspaceIds.length > 30) {
      console.warn("User is in more than 30 workspaces. Fetching only the first 30 for now due to query limitations.");
    }
    const limitedWorkspaceIds = workspaceIds.slice(0, 30);


    if (limitedWorkspaceIds.length === 0) return [];

    const workspacesCollection = collection(db, 'workspaces');
    const workspaceQuery = query(workspacesCollection, where(documentId(), 'in', limitedWorkspaceIds));
    const workspaceDocSnapshots = await getDocs(workspaceQuery);

    const workspaces: Workspace[] = workspaceDocSnapshots.docs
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
      return null; // User is not an active member of this workspace
    }
    const workspaceRef = doc(db, 'workspaces', workspaceId);
    const workspaceSnap = await getDoc(workspaceRef);
    if (workspaceSnap.exists()) {
      return { id: workspaceSnap.id, ...workspaceSnap.data() } as Workspace;
    } else {
      return null; // Workspace itself doesn't exist
    }
  } catch (error) {
    console.error(`Error fetching workspace ${workspaceId} for user ${userId}: `, error);
    throw new Error('Could not fetch workspace details.');
  }
};


// --- Workspace Member Management ---
export const getWorkspaceMembers = async (workspaceId: string): Promise<WorkspaceMember[]> => {
  try {
    const membersCollection = collection(db, 'workspaceMembers');
    const q = query(membersCollection, where('workspaceId', '==', workspaceId), where('status', '==', 'active'));
    const querySnapshot = await getDocs(q);
    const members: WorkspaceMember[] = [];
    querySnapshot.forEach((docSnap) => {
      members.push({ id: docSnap.id, ...docSnap.data() } as WorkspaceMember);
    });
    return members.sort((a, b) => (a.email || "").localeCompare(b.email || ""));
  } catch (error) {
    console.error(`Error fetching members for workspace ${workspaceId}: `, error);
    throw new Error('Could not fetch workspace members.');
  }
};

export const removeWorkspaceMember = async (workspaceId: string, memberToRemoveDocId: string, currentUserId: string): Promise<void> => {
  const workspaceRef = doc(db, 'workspaces', workspaceId);
  const memberRef = doc(db, 'workspaceMembers', memberToRemoveDocId);

  try {
    const workspaceSnap = await getDoc(workspaceRef);
    if (!workspaceSnap.exists() || workspaceSnap.data()?.ownerId !== currentUserId) {
      throw new Error("Only the workspace owner can remove members.");
    }

    const memberSnap = await getDoc(memberRef);
    if (!memberSnap.exists()) {
      throw new Error("Member not found.");
    }
    if (memberSnap.data()?.userId === workspaceSnap.data()?.ownerId) {
      throw new Error("Workspace owner cannot remove themselves.");
    }
    if (memberSnap.data()?.workspaceId !== workspaceId) {
        throw new Error("Member does not belong to this workspace.");
    }

    await deleteDoc(memberRef);
  } catch (error) {
    console.error(`Error removing member ${memberToRemoveDocId} from workspace ${workspaceId}: `, error);
    if (error instanceof Error) {
        throw error;
    }
    throw new Error('Could not remove member from workspace.');
  }
};

export const updateWorkspaceMemberRole = async (
  workspaceId: string,
  memberToUpdateDocId: string,
  newRole: WorkspaceMemberRole,
  currentUserId: string
): Promise<void> => {
  const workspaceRef = doc(db, 'workspaces', workspaceId);
  const memberToUpdateRef = doc(db, 'workspaceMembers', memberToUpdateDocId);
  
  try {
    const workspaceSnap = await getDoc(workspaceRef);
    if (!workspaceSnap.exists() || workspaceSnap.data()?.ownerId !== currentUserId) {
      throw new Error("Only the workspace owner can change member roles.");
    }
    
    // If demoting an owner, ensure there's at least one other owner.
    const memberToUpdateSnap = await getDoc(memberToUpdateRef);
    if (memberToUpdateSnap.exists() && memberToUpdateSnap.data()?.role === 'owner' && newRole !== 'owner') {
        const membersCollection = collection(db, 'workspaceMembers');
        const ownerQuery = query(membersCollection, where('workspaceId', '==', workspaceId), where('role', '==', 'owner'), where('status', '==', 'active'));
        const ownerSnapshots = await getDocs(ownerQuery);
        if (ownerSnapshots.docs.length <= 1) {
          throw new Error("Cannot demote the last owner. Please promote another member to owner first.");
        }
    }

    // Proceed with the update
    await updateDoc(memberToUpdateRef, { role: newRole });

  } catch (error) {
    console.error(`Error updating role for member ${memberToUpdateDocId}: `, error);
    if (error instanceof Error) {
      throw error; // Re-throw specific errors for UI feedback
    }
    throw new Error("Could not update member role.");
  }
};


// --- Workspace Invitation Functions ---

export const processInviteAndAddMember = async (
  newUserId: string,
  newUserEmail: string,
  token: string
): Promise<ProcessInviteResult | null> => {
  const invitationsRef = collection(db, 'workspaceInvitations');
  const q = query(invitationsRef, where('token', '==', token), where('status', '==', 'active_permanent'));
  const inviteSnapshots = await getDocs(q);

  if (inviteSnapshots.empty) {
    return null;
  }

  const inviteDoc = inviteSnapshots.docs[0]; 
  const invitation = { id: inviteDoc.id, ...inviteDoc.data() } as WorkspaceInvitation;
  const workspaceId = invitation.workspaceId;
  const roleToAssign = invitation.roleToAssign || 'member';

  const membersCollection = collection(db, 'workspaceMembers');
  const existingMemberQuery = query(
    membersCollection,
    where('workspaceId', '==', workspaceId),
    where('userId', '==', newUserId)
  );
  const existingMemberSnap = await getDocs(existingMemberQuery);

  const batch = writeBatch(db);
  let joinStatus: ProcessInviteResult['status'] = 'newly_joined';
  let memberRoleToUse = roleToAssign;

  if (!existingMemberSnap.empty) {
    const existingMemberDocRef = existingMemberSnap.docs[0].ref;
    const existingMemberData = existingMemberSnap.docs[0].data() as WorkspaceMember;
    
    if (existingMemberData.status === 'active') {
        joinStatus = 'already_active_member';
        memberRoleToUse = existingMemberData.role;
    } else {
      batch.update(existingMemberDocRef, {
        email: newUserEmail,
        role: roleToAssign,
        status: 'active',
        joinedAt: serverTimestamp() as Timestamp,
      });
      joinStatus = 'reactivated_member';
    }
  } else {
    const newMemberRef = doc(collection(db, 'workspaceMembers'));
    batch.set(newMemberRef, {
      workspaceId: workspaceId,
      userId: newUserId,
      email: newUserEmail,
      role: roleToAssign,
      status: 'active',
      joinedAt: serverTimestamp() as Timestamp,
    });
  }
  
  try {
    await batch.commit();
    
    const workspaceDocSnap = await getDoc(doc(db, 'workspaces', workspaceId));
    if (workspaceDocSnap.exists()) {
      const workspaceData = workspaceDocSnap.data() as Workspace;
      return { 
        workspaceId, 
        workspaceName: workspaceData.name || 'Unnamed Workspace',
        assignedRole: memberRoleToUse,
        status: joinStatus
      };
    } else {
      throw new Error(`Workspace with ID ${workspaceId} not found.`);
    }
  } catch (error) {
    console.error(`Error committing batch for permanent token ${token}, user ${newUserId}:`, error);
    throw new Error(`Failed to commit database changes for invitation processing. Original error: ${error}`);
  }
};



export const generateWorkspaceInvitationToken = async (workspaceId: string, ownerId: string, roleToAssign: WorkspaceMemberRole): Promise<string> => {
  if (!workspaceId || !ownerId) {
    throw new Error("Workspace and Owner ID are required to generate an invite token.");
  }
   if (!roleToAssign || !['reviewer', 'compliance', 'editor', 'member', 'writer'].includes(roleToAssign)) {
    throw new Error("A valid role (reviewer, compliance, editor, member, writer) must be specified for the invite link.");
  }

  const invitationsRef = collection(db, 'workspaceInvitations');
  const q = query(
    invitationsRef,
    where('workspaceId', '==', workspaceId),
    where('roleToAssign', '==', roleToAssign),
    where('status', '==', 'active_permanent')
  );
  const existingInvites = await getDocs(q);

  if (!existingInvites.empty) {
    const existingToken = existingInvites.docs[0].data().token;
    return existingToken;
  }

  const token = `${workspaceId}_${roleToAssign}_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`;
  
  await addDoc(collection(db, 'workspaceInvitations'), {
    workspaceId,
    token,
    createdBy: ownerId,
    roleToAssign,
    createdAt: serverTimestamp() as Timestamp,
    status: 'active_permanent',
  });

  return token;
};

// --- Compliance Functions ---
export const updateBlogComplianceStatus = async (
  blogId: string,
  newStatus: BlogDocument['complianceStatus'],
  complianceOfficerId: string,
  complianceOfficerName: string,
  notes?: string | null,
  rejectionReason?: string | null
): Promise<void> => {
  try {
    const blogRef = doc(db, 'blogs', blogId);
    const updateData: Partial<BlogData> = {
      complianceStatus: newStatus,
      complianceCheckedBy: complianceOfficerId,
      complianceOfficerName: complianceOfficerName,
      complianceCheckedAt: serverTimestamp() as Timestamp,
      complianceNotes: notes || null,
      updatedAt: serverTimestamp() as Timestamp,
    };

    if (newStatus === 'nonCompliant') {
      updateData.complianceRejectionReason = rejectionReason || 'No specific reason provided.';
      updateData.reviewStatus = 'draft'; // Send back to draft in workspace
      updateData.reviewerId = null;
      updateData.reviewerName = null;
    } else if (newStatus === 'compliant') {
      updateData.complianceRejectionReason = null;
    }

    await updateDoc(blogRef, updateData as Record<string, any>);
  } catch (error) {
    console.error(`Error updating compliance status for blog ${blogId}: `, error);
    throw new Error('Could not update blog compliance status.');
  }
};

export const publishBlog = async (blogId: string, publisherId: string, blogUrl: string): Promise<void> => {
  try {
    const blogRef = doc(db, 'blogs', blogId);
    await updateDoc(blogRef, {
      complianceStatus: 'published',
      publishedAt: serverTimestamp(),
      publishedBy: publisherId,
      updatedAt: serverTimestamp(),
      blogUrl: blogUrl,
    });
  } catch (error) {
    console.error(`Error publishing blog ${blogId}:`, error);
    throw new Error('Could not publish blog.');
  }
};

// --- Humanization Log Functions ---
export const logHumanizationEvent = async (logData: Omit<HumanizationLog, 'humanizedAt'>): Promise<void> => {
  try {
    await addDoc(collection(db, 'humanizationLogs'), {
      ...logData,
      humanizedAt: serverTimestamp(),
    });
  } catch (error) {
    console.error('Error logging humanization event: ', error);
    // We don't throw an error here to prevent the UI from failing if logging fails.
    // It's a non-critical operation.
  }
};

// --- Knowledge Base Functions ---

export const getKnowledgeBasesForWorkspace = async (workspaceId: string): Promise<KnowledgeBaseDocument[]> => {
  try {
    if (!workspaceId) return [];
    const kbCollection = collection(db, 'knowledgeBases');
    const q = query(kbCollection, where('workspaceId', '==', workspaceId));
    const querySnapshot = await getDocs(q);
    const knowledgeBases: KnowledgeBaseDocument[] = [];
    querySnapshot.forEach((doc) => {
      knowledgeBases.push({ id: doc.id, ...doc.data() } as KnowledgeBaseDocument);
    });
    return knowledgeBases.sort((a, b) => b.updatedAt.seconds - a.updatedAt.seconds);
  } catch (error) {
    console.error('Error fetching knowledge bases for workspace: ', error);
    throw new Error('Could not fetch knowledge base content for the workspace.');
  }
};

export const getAllKbsForUserAcrossWorkspaces = async (userId: string): Promise<{workspaceId: string, workspaceName: string, kbs: KnowledgeBaseDocument[]}[]> => {
    // 1. Get all workspaces for user
    const workspaces = await getUserWorkspaces(userId);
    if (workspaces.length === 0) return [];
    
    const workspaceIds = workspaces.map(ws => ws.id);

    // 2. Fetch all KBs for those workspaces, handling the 'in' query limit of 30
    const kbPromises = [];
    for (let i = 0; i < workspaceIds.length; i += 30) {
        const chunk = workspaceIds.slice(i, i + 30);
        if (chunk.length > 0) {
            const q = query(collection(db, 'knowledgeBases'), where('workspaceId', 'in', chunk));
            kbPromises.push(getDocs(q));
        }
    }
    const querySnapshots = await Promise.all(kbPromises);
    
    const allKbs: KnowledgeBaseDocument[] = [];
    querySnapshots.forEach(snapshot => {
        snapshot.forEach(doc => {
            allKbs.push({ id: doc.id, ...doc.data() } as KnowledgeBaseDocument);
        });
    });

    // 3. Group KBs by workspace
    const groupedKbs = workspaces.map(ws => ({
        workspaceId: ws.id,
        workspaceName: ws.name,
        kbs: allKbs.filter(kb => kb.workspaceId === ws.id).sort((a,b) => b.updatedAt.seconds - a.updatedAt.seconds)
    }));

    return groupedKbs.filter(group => group.kbs.length > 0);
};

export const getKnowledgeBaseById = async (knowledgeBaseId: string): Promise<KnowledgeBaseDocument | null> => {
  try {
    const docRef = doc(db, 'knowledgeBases', knowledgeBaseId);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() } as KnowledgeBaseDocument;
    } else {
      return null;
    }
  } catch (error) {
    console.error(`Error fetching knowledge base by ID ${knowledgeBaseId}:`, error);
    throw new Error('Could not fetch knowledge base content.');
  }
};

export const saveKnowledgeBase = async (userId: string, workspaceId: string, title: string, contentHtml: string, knowledgeBaseId?: string): Promise<string> => {
  try {
    if (!workspaceId) {
      throw new Error("Workspace ID is required to save a knowledge base article.");
    }
    if (knowledgeBaseId && knowledgeBaseId !== 'new') {
      // Update existing document
      const docRef = doc(db, 'knowledgeBases', knowledgeBaseId);
      await updateDoc(docRef, {
        title,
        contentHtml,
        updatedAt: serverTimestamp() as Timestamp,
      });
      return knowledgeBaseId;
    } else {
      // Create new document
      const docRef = await addDoc(collection(db, 'knowledgeBases'), {
        userId,
        workspaceId,
        title,
        contentHtml,
        createdAt: serverTimestamp() as Timestamp,
        updatedAt: serverTimestamp() as Timestamp,
      });
      return docRef.id;
    }
  } catch (error) {
    console.error('Error saving knowledge base: ', error);
    throw new Error('Could not save knowledge base content.');
  }
};

export const deleteKnowledgeBase = async (knowledgeBaseId: string): Promise<void> => {
    try {
        const docRef = doc(db, 'knowledgeBases', knowledgeBaseId);
        await deleteDoc(docRef);
    } catch (error) {
        console.error('Error deleting knowledge base: ', error);
        throw new Error('Could not delete knowledge base.');
    }
};

// --- Content Research Functions ---
export const saveScrapedContent = async (userId: string, sourceUrl: string, scrapedHtml: string): Promise<string> => {
  try {
    const docRef = await addDoc(collection(db, 'contentResearch'), {
      userId,
      sourceUrl,
      scrapedHtml,
      createdAt: serverTimestamp() as Timestamp,
    });
    return docRef.id;
  } catch (error) {
    console.error('Error saving scraped content: ', error);
    throw new Error('Could not save scraped content to Firebase.');
  }
};

export const isGa4Connected = async (userId: string): Promise<boolean> => {
  try {
    const tokenDocRef = doc(db, 'ga4_tokens', userId);
    const docSnap = await getDoc(tokenDocRef);
    return docSnap.exists();
  } catch (error) {
    console.error("Error checking GA4 connection status:", error);
    return false;
  }
};

export const isGscConnected = async (userId: string): Promise<boolean> => {
  try {
    const tokenDocRef = doc(db, 'gsc_tokens', userId);
    const docSnap = await getDoc(tokenDocRef);
    return docSnap.exists();
  } catch (error) {
    console.error("Error checking GSC connection status:", error);
    return false;
  }
};

export const disconnectGoogleService = async (userId: string, service: 'ga4' | 'gsc'): Promise<void> => {
  if (!userId) {
    throw new Error("User not authenticated.");
  }
  if (!service || (service !== 'ga4' && service !== 'gsc')) {
    throw new Error("Invalid service specified for disconnection.");
  }

  const collectionName = service === 'ga4' ? 'ga4_tokens' : 'gsc_tokens';
  const tokenDocRef = doc(db, collectionName, userId);

  try {
    await deleteDoc(tokenDocRef);
  } catch (error) {
    console.error(`Error disconnecting ${service} for user ${userId}:`, error);
    throw new Error(`Failed to disconnect ${service.toUpperCase()}. Please try again.`);
  }
};


export const getGscConnectionDetails = async (userId: string): Promise<GscConnectionDetails | null> => {
  try {
    const tokenDocRef = doc(db, 'gsc_tokens', userId);
    const docSnap = await getDoc(tokenDocRef);
    if (docSnap.exists()) {
      const data = docSnap.data();
      return {
        refreshToken: data.refreshToken,
        sites: data.sites || [],
        initialReportSite: data.initialReportSite || '',
        initialTotalClicks: data.initialTotalClicks ?? 0,
        initialTotalImpressions: data.initialTotalImpressions ?? 0,
      };
    }
    return null;
  } catch (error) {
    console.error("Error fetching GSC connection details:", error);
    throw new Error("Could not fetch GSC connection details.");
  }
};

export const getGa4ConnectionDetails = async (userId: string): Promise<Ga4ConnectionDetails | null> => {
  try {
    const tokenDocRef = doc(db, 'ga4_tokens', userId);
    const docSnap = await getDoc(tokenDocRef);
    if (docSnap.exists()) {
      const data = docSnap.data();
      return {
        refreshToken: data.refreshToken,
        properties: data.properties || [],
        initialTotalSessions: data.initialTotalSessions ?? 0,
        initialTotalLeads: data.initialTotalLeads ?? 0,
        initialPropertyId: data.initialPropertyId || '',
        initialTotalRevenue: data.initialTotalRevenue ?? 0,
      };
    }
    return null;
  } catch (error) {
    console.error("Error fetching GA4 connection details:", error);
    throw new Error("Could not fetch GA4 connection details.");
  }
};

// --- Admin Functions ---
export const getAllBlogsForAdmin = async (): Promise<BlogDocument[]> => {
  try {
    const blogsCollection = collection(db, 'blogs');
    const q = query(blogsCollection);
    const querySnapshot = await getDocs(q);
    const blogs: BlogDocument[] = [];
    querySnapshot.forEach((doc) => {
      blogs.push({ id: doc.id, ...doc.data() } as BlogDocument);
    });
    return blogs.sort((a, b) => {
      const timeA = (a.updatedAt ?? a.createdAt)?.seconds ?? 0;
      const timeB = (b.updatedAt ?? b.createdAt)?.seconds ?? 0;
      return timeB - timeA;
    });
  } catch (error) {
    console.error('Error fetching all blogs for admin: ', error);
    throw new Error('Could not fetch all blogs.');
  }
};

export const getAllWorkspacesForAdmin = async (): Promise<Workspace[]> => {
  try {
    const workspacesCollection = collection(db, 'workspaces');
    const q = query(workspacesCollection);
    const querySnapshot = await getDocs(q);
    const workspaces: Workspace[] = [];
    querySnapshot.forEach((doc) => {
      workspaces.push({ id: doc.id, ...doc.data() } as Workspace);
    });
    return workspaces;
  } catch (error) {
    console.error('Error fetching all workspaces for admin: ', error);
    throw new Error('Could not fetch all workspaces.');
  }
};

export const getAllWorkspaceMembersForAdmin = async (): Promise<WorkspaceMember[]> => {
  try {
    const membersCollection = collection(db, 'workspaceMembers');
    const q = query(membersCollection, where('status', '==', 'active'));
    const querySnapshot = await getDocs(q);
    const members: WorkspaceMember[] = [];
    querySnapshot.forEach((doc) => {
      members.push({ id: doc.id, ...doc.data() } as WorkspaceMember);
    });
    return members;
  } catch (error) {
    console.error('Error fetching all workspace members for admin: ', error);
    throw new Error('Could not fetch all workspace members.');
  }
};

export const saveRequirement = async (data: { count: number; startDate: Date; endDate: Date; userId: string; workspaceId: string }): Promise<string> => {
  try {
    const requirementsCollection = collection(db, 'requirements');
    const docRef = await addDoc(requirementsCollection, {
      count: data.count,
      startDate: Timestamp.fromDate(data.startDate),
      endDate: Timestamp.fromDate(data.endDate),
      authorId: data.userId,
      workspaceId: data.workspaceId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    console.error('Error saving requirement:', error);
    throw new Error('Could not save requirement.');
  }
};

export const getRequirements = async (): Promise<RequirementDocument[]> => {
  try {
    const requirementsCollection = collection(db, 'requirements');
    const q = query(requirementsCollection);
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as RequirementDocument));
  } catch (error) {
    console.error('Error fetching requirements:', error);
    throw new Error('Could not fetch requirements.');
  }
};


