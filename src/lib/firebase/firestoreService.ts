
import { db } from '@/lib/firebase';
import { collection, addDoc, serverTimestamp, query, where, getDocs, doc, updateDoc, deleteDoc, Timestamp, writeBatch, getDoc, FieldPath, documentId, type FieldValue } from 'firebase/firestore';

export interface BlogData {
  userId: string;
  title: string;
  contentHtml: string;
  metaTitle: string;
  metaDescription: string;
  writerName: string;
  tone?: string; // Added tone
  workspaceId?: string | null;
  reviewStatus?: 'draft' | 'inReview' | 'approved' | 'rejected' | null;
  reviewerId?: string | null;
  reviewerName?: string | null;
  reviewComments?: string | null;
  complianceStatus?: 'pending' | 'compliant' | 'nonCompliant' | 'needsManualReview' | null;
  complianceCheckedBy?: string | null;
  complianceOfficerName?: string | null;
  complianceCheckedAt?: Timestamp | null;
  complianceNotes?: string | null;
  complianceRejectionReason?: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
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
  status: 'pending' | 'accepted' | 'expired' | 'failed_processing';
  acceptedByUserId?: string;
  acceptedAt?: Timestamp;
}

export interface ProcessInviteResult {
  workspaceId: string;
  workspaceName: string;
  assignedRole: WorkspaceMemberRole;
  status: 'newly_joined' | 'already_active_member' | 'reactivated_member';
}


// Function to save a new blog post (personal initially)
export const saveBlogPost = async (
  userId: string,
  title: string,
  contentHtml: string,
  metaTitle: string,
  metaDescription: string,
  writerName: string,
  tone?: string // Added optional tone parameter
): Promise<string> => {
  try {
    const docRef = await addDoc(collection(db, 'blogs'), {
      userId,
      title,
      contentHtml,
      metaTitle,
      metaDescription,
      writerName,
      tone: tone || null, // Store tone, default to null if not provided
      workspaceId: null,
      reviewStatus: 'draft',
      reviewerId: null,
      reviewerName: null,
      reviewComments: null,
      complianceStatus: 'pending',
      complianceCheckedBy: null,
      complianceOfficerName: null,
      complianceCheckedAt: null,
      complianceNotes: null,
      complianceRejectionReason: null,
      createdAt: serverTimestamp() as Timestamp,
      updatedAt: serverTimestamp() as Timestamp,
    });
    return docRef.id;
  } catch (error) {
    console.error('Error saving blog post: ', error);
    throw new Error('Could not save blog post.');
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
      reviewStatus: 'draft', // Set to draft when first sent to workspace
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
    console.warn("getBlogsForCompliancePipeline called without workspaceId. Returning empty array.");
    return [];
  }
  try {
    const blogsCollection = collection(db, 'blogs');

    const q1 = query(blogsCollection, where('workspaceId', '==', workspaceId), where('reviewStatus', '==', 'approved'));
    const q2 = query(blogsCollection, where('workspaceId', '==', workspaceId), where('complianceStatus', '==', 'compliant'));
    const q3 = query(blogsCollection, where('workspaceId', '==', workspaceId), where('complianceStatus', '==', 'nonCompliant'));

    const [snapshot1, snapshot2, snapshot3] = await Promise.all([
      getDocs(q1),
      getDocs(q2),
      getDocs(q3),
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
        console.log('No such document with ID:', blogId);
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
  metaDescription: string
): Promise<void> => {
  try {
    const blogRef = doc(db, 'blogs', blogId);
    await updateDoc(blogRef, {
      title,
      contentHtml,
      metaTitle,
      metaDescription,
      updatedAt: serverTimestamp() as Timestamp,
    });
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


// --- Workspace Invitation Functions ---

export const processInviteAndAddMember = async (
  newUserId: string,
  newUserEmail: string,
  token: string
): Promise<ProcessInviteResult | null> => {
  console.log(`[processInviteAndAddMember] Start: Processing token ${token} for user ${newUserId} (${newUserEmail})`);
  const invitationsRef = collection(db, 'workspaceInvitations');
  const q = query(invitationsRef, where('token', '==', token), where('status', '==', 'pending'));
  const inviteSnapshots = await getDocs(q);

  if (inviteSnapshots.empty) {
    console.warn(`[processInviteAndAddMember] No PENDING invitation found for token: ${token}.`);
    // Check if it was already accepted by this user OR if the token is simply invalid/expired
    const anyStatusQuery = query(invitationsRef, where('token', '==', token));
    const anyStatusSnap = await getDocs(anyStatusQuery);
    if (!anyStatusSnap.empty) {
        const existingInviteData = anyStatusSnap.docs[0].data() as WorkspaceInvitation;
        if (existingInviteData.status === 'accepted' && existingInviteData.acceptedByUserId === newUserId) {
            console.warn(`[processInviteAndAddMember] Token ${token} was ALREADY ACCEPTED by user ${newUserId} for workspace ${existingInviteData.workspaceId}.`);
            const workspaceDoc = await getDoc(doc(db, 'workspaces', existingInviteData.workspaceId));
            if (workspaceDoc.exists()) {
                const workspaceData = workspaceDoc.data() as Workspace;
                // Fetch existing member to confirm their role
                const membersCollection = collection(db, 'workspaceMembers');
                const existingMemberQuery = query(
                    membersCollection,
                    where('workspaceId', '==', existingInviteData.workspaceId),
                    where('userId', '==', newUserId),
                    where('status', '==', 'active')
                );
                const existingMemberSnap = await getDocs(existingMemberQuery);
                let currentRole: WorkspaceMemberRole = existingInviteData.roleToAssign || 'member'; // Fallback to invite role
                if (!existingMemberSnap.empty) {
                    currentRole = existingMemberSnap.docs[0].data().role as WorkspaceMemberRole;
                }
                return { 
                    workspaceId: existingInviteData.workspaceId, 
                    workspaceName: workspaceData.name || 'Unnamed Workspace', 
                    assignedRole: currentRole,
                    status: 'already_active_member'
                };
            }
        } else {
            console.warn(`[processInviteAndAddMember] Token ${token} found but status is '${existingInviteData.status}'.`);
        }
    } else {
        console.warn(`[processInviteAndAddMember] Token ${token} does not exist in invitations collection or is malformed.`);
    }
    return null;
  }

  const inviteDoc = inviteSnapshots.docs[0]; 
  const invitation = { id: inviteDoc.id, ...inviteDoc.data() } as WorkspaceInvitation;
  const workspaceId = invitation.workspaceId;
  const roleToAssign = invitation.roleToAssign || 'member'; // Use role from invite, fallback to 'member'
  console.log(`[processInviteAndAddMember] Found PENDING invitation ${invitation.id} for workspace ${workspaceId} to assign role: ${roleToAssign}`);

  const membersCollection = collection(db, 'workspaceMembers');
  const existingMemberQuery = query(
    membersCollection,
    where('workspaceId', '==', workspaceId),
    where('userId', '==', newUserId)
  );
  const existingMemberSnap = await getDocs(existingMemberQuery);

  const batch = writeBatch(db);
  let joinStatus: ProcessInviteResult['status'] = 'newly_joined';

  if (!existingMemberSnap.empty) {
    const existingMemberDocRef = existingMemberSnap.docs[0].ref;
    const existingMemberData = existingMemberSnap.docs[0].data() as WorkspaceMember;
    if (existingMemberData.status === 'active') {
        console.warn(`[processInviteAndAddMember] User ${newUserId} is ALREADY AN ACTIVE member of workspace ${workspaceId}. Role remains ${existingMemberData.role}. Invite role was ${roleToAssign}.`);
        joinStatus = 'already_active_member';
        // Do not change their role if they are already an active member.
    } else {
      console.log(`[processInviteAndAddMember] User ${newUserId} has an INACTIVE record in workspace ${workspaceId}. Reactivating with role ${roleToAssign}.`);
      batch.update(existingMemberDocRef, {
        email: newUserEmail, // Update email in case it changed
        role: roleToAssign,
        status: 'active',
        joinedAt: serverTimestamp() as Timestamp,
      });
      joinStatus = 'reactivated_member';
    }
  } else {
    console.log(`[processInviteAndAddMember] User ${newUserId} is NEW to workspace ${workspaceId}. Creating new member entry with role ${roleToAssign}.`);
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

  console.log(`[processInviteAndAddMember] Updating invitation ${invitation.id} status to 'accepted'.`);
  batch.update(doc(db, 'workspaceInvitations', invitation.id), {
    status: 'accepted',
    acceptedByUserId: newUserId,
    acceptedAt: serverTimestamp() as Timestamp,
  });

  try {
    console.log(`[processInviteAndAddMember] Committing batch for token ${token}, user ${newUserId}.`);
    await batch.commit();
    console.log(`[processInviteAndAddMember] Batch committed successfully for token ${token}.`);
    const workspaceDocSnap = await getDoc(doc(db, 'workspaces', workspaceId));
    if (workspaceDocSnap.exists()) {
      const workspaceData = workspaceDocSnap.data() as Workspace;
      console.log(`[processInviteAndAddMember] Successfully processed invite. Workspace: ${workspaceData.name}`);
      return { 
        workspaceId, 
        workspaceName: workspaceData.name || 'Unnamed Workspace',
        assignedRole: joinStatus === 'already_active_member' && !existingMemberSnap.empty ? (existingMemberSnap.docs[0].data().role as WorkspaceMemberRole) : roleToAssign,
        status: joinStatus
      };
    } else {
      console.error(`[processInviteAndAddMember] CRITICAL: Workspace ${workspaceId} NOT FOUND after processing invite ${invitation.id}.`);
      await updateDoc(doc(db, 'workspaceInvitations', invitation.id), { status: 'failed_processing' });
      return null;
    }
  } catch (error) {
    console.error(`[processInviteAndAddMember] Error committing batch for token ${token}, user ${newUserId}:`, error);
    try {
        await updateDoc(doc(db, 'workspaceInvitations', invitation.id), { status: 'failed_processing' });
    } catch (updateError) {
        console.error(`[processInviteAndAddMember] Failed to mark invitation ${invitation.id} as 'failed_processing' after batch error:`, updateError);
    }
    throw new Error(`Failed to commit database changes for invitation processing. Original error: ${error}`);
  }
};



export const generateWorkspaceInvitationToken = async (workspaceId: string, ownerId: string, roleToAssign: WorkspaceMemberRole): Promise<string> => {
  if (!workspaceId) throw new Error("Workspace ID is required to generate an invite token.");
  if (!ownerId) throw new Error("Owner ID is required to generate an invite token.");
  if (!roleToAssign || !['reviewer', 'compliance', 'editor', 'member', 'writer'].includes(roleToAssign)) {
    throw new Error("A valid role (reviewer, compliance, editor, member, writer) must be specified for the invite link.");
  }

  const token = `${workspaceId}_${ownerId}_${roleToAssign}_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`;
  
  // Consider expiring only old tokens *for the same role* if that's desired, or all pending for the workspace.
  // For now, expiring all pending for the workspace for simplicity.
  const existingTokenQuery = query(
    collection(db, 'workspaceInvitations'), 
    where('workspaceId', '==', workspaceId),
    // where('roleToAssign', '==', roleToAssign), // Optional: only expire tokens for the same role
    where('status', '==', 'pending')
  );
  const existingPendingInvites = await getDocs(existingTokenQuery);

  const batch = writeBatch(db);
  existingPendingInvites.forEach(docSnap => {
    console.log(`[generateWorkspaceInvitationToken] Expiring old pending invite ${docSnap.id} (role: ${docSnap.data().roleToAssign}) for workspace ${workspaceId}`);
    batch.update(docSnap.ref, { status: 'expired' });
  });

  const newInviteRef = doc(collection(db, 'workspaceInvitations'));
  batch.set(newInviteRef, {
    workspaceId,
    token,
    createdBy: ownerId,
    roleToAssign: roleToAssign, 
    createdAt: serverTimestamp() as Timestamp,
    status: 'pending',
  });
  console.log(`[generateWorkspaceInvitationToken] Creating new pending invite ${newInviteRef.id} with token ${token} for role ${roleToAssign} in workspace ${workspaceId}`);
  await batch.commit();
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

