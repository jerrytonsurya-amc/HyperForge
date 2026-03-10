

"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth, ROLES } from "@/contexts/AuthContext";
import {
  getWorkspaceByIdForUser,
  generateWorkspaceInvitationToken,
  type Workspace,
  getWorkspaceMembers,
  type WorkspaceMember,
  removeWorkspaceMember,
  getWorkspaceBlogs,
  type BlogDocument as WorkspaceBlogDocument,
  type WorkspaceMemberRole,
  updateWorkspaceMemberRole,
  publishBlog,
  createBlogBrief,
  assignBriefToWriter,
} from "@/lib/firebase/firestoreService";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, ArrowLeft, Settings, Users, FileText, Link as LinkIcon, Share2, Copy, Trash2, UserX, Eye, AlertCircle, FileEdit, ThumbsUp, ThumbsDown, UserCheck, UserCog, PenSquare, ChevronDown, ChevronsUpDown, UserRoundCog, ShieldCheck, ShieldX, Rocket, ClipboardList, PlusCircle, Wand2, CalendarIcon as CalendarIconLucide } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState, useMemo, useEffect } from "react";
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useToast } from "@/hooks/use-toast";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Timestamp } from "firebase/firestore";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { format } from "date-fns";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";


const createWorkspaceBlogSnippet = (html: string | undefined, maxLength: number = 100): string => {
  if (typeof window === 'undefined' || !html) return "No content preview available.";
  try {
    const tempDiv = document.createElement("div");
    tempDiv.innerHTML = html;
    const text = tempDiv.textContent || tempDiv.innerText || "";
    if (!text.trim()) return "No content preview available.";
    return text.length > maxLength ? text.substring(0, maxLength) + "..." : text;
  } catch (error) {
    return "Content preview unavailable.";
  }
};

const formatWorkspaceBlogDate = (timestamp: Timestamp | Date | undefined): string => {
  if (!timestamp) return "Unknown date";
  const date = timestamp instanceof Timestamp ? timestamp.toDate() : timestamp;
  return date.toLocaleDateString();
};

const getReviewStatusBadgeVariant = (status: WorkspaceBlogDocument['reviewStatus']) => {
    switch (status) {
      case 'approved': return 'default';
      case 'rejected': return 'destructive';
      case 'inReview':
      case 'draft': 
      default: return 'outline';
    }
};

const getComplianceStatusBadgeVariant = (status: WorkspaceBlogDocument['complianceStatus']) => {
    switch (status) {
        case 'compliant': return 'default'; 
        case 'nonCompliant': return 'destructive';
        case 'published': return 'default'; 
        case 'pending':
        case 'needsManualReview':
            return 'secondary'; 
        default: return 'outline';
    }
};

interface KanbanColumnProps {
  title: string;
  icon: React.ElementType;
  blogs: WorkspaceBlogDocument[];
  workspaceId: string;
  columnId: 'brief' | 'needsAction' | 'approvedForCompliance' | 'compliant' | 'published' | 'rejected' | 'nonCompliant';
  onPublish?: (blog: WorkspaceBlogDocument) => void;
  isPublishing?: boolean;
  publishingBlogId?: string | null;
  onOpenCreateBrief?: () => void;
  briefStatusMap?: Map<string, { status: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }>;
  members?: WorkspaceMember[];
  onAssignBrief?: (data: { blogId: string; newUserId: string; newWriterName: string }) => void;
  isAssigningBrief?: boolean;
  assigningBriefId?: string | null;
}

const WorkspaceKanbanColumn: React.FC<KanbanColumnProps> = ({ title, icon: Icon, blogs, workspaceId, columnId, onPublish, isPublishing, publishingBlogId, onOpenCreateBrief, briefStatusMap, members, onAssignBrief, isAssigningBrief, assigningBriefId }) => {
  return (
    <Card className="flex-1 min-w-[320px] md:min-w-[350px] shadow-md bg-muted/30 flex flex-col max-h-[calc(100vh-18rem)]">
      <CardHeader className="border-b sticky top-0 bg-muted/30 z-10">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold flex items-center gap-2">
            <Icon className="h-5 w-5 text-primary" />
            {title}
            <Badge variant="secondary">{blogs.length}</Badge>
          </CardTitle>
          {columnId === 'brief' && onOpenCreateBrief && (
            <Button variant="ghost" size="icon" onClick={onOpenCreateBrief} className="h-7 w-7">
              <PlusCircle className="h-5 w-5" />
              <span className="sr-only">Create Brief</span>
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="p-4 space-y-4 overflow-y-auto flex-grow">
        {blogs.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">No items in this category.</p>
        ) : columnId === 'brief' ? (
          blogs.map((brief) => {
            const briefStatus = briefStatusMap?.get(brief.id);
            const isOverdue = brief.dueDate && brief.dueDate.toDate() < new Date() && brief.reviewStatus === 'brief';
            return (
              <Card key={brief.id} className={cn("shadow-lg bg-background", isOverdue && "border-destructive bg-destructive/5")}>
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <CardTitle className="font-headline text-md">{brief.title}</CardTitle>
                    {briefStatus && <Badge variant={briefStatus.variant}>{briefStatus.status}</Badge>}
                  </div>
                  <CardDescription className="text-xs">
                    By: {brief.writerName}
                  </CardDescription>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground space-y-1">
                  <p><strong>Primary Keyword:</strong> {brief.primaryKeyword}</p>
                  <p><strong>Target Words:</strong> {brief.targetWordCount}</p>
                  {brief.dueDate && (
                    <div className={cn("flex items-center gap-1.5 pt-1", isOverdue && "text-destructive font-medium")}>
                        <CalendarIconLucide className="h-3.5 w-3.5" />
                        <span>Due: {format(brief.dueDate.toDate(), "MMM d, yyyy")}</span>
                        {isOverdue && <Badge variant="destructive" className="h-5">Overdue</Badge>}
                    </div>
                  )}
                </CardContent>
                <CardFooter className="flex-col items-stretch gap-2">
                  <Button size="sm" className="w-full" asChild>
                      <Link href={`/dashboard/ai-blog-writer?briefId=${brief.id}&title=${encodeURIComponent(brief.title)}&primaryKeyword=${encodeURIComponent(brief.primaryKeyword || '')}&secondaryKeyword=${encodeURIComponent(brief.secondaryKeyword || '')}&targetWordCount=${brief.targetWordCount || 1000}&blogStructure=${encodeURIComponent(brief.blogStructure || '')}`}>
                          <Wand2 className="mr-2 h-4 w-4" />
                          Generate
                      </Link>
                  </Button>
                  {onAssignBrief && members && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="sm" className="w-full" disabled={isAssigningBrief}>
                          {isAssigningBrief && assigningBriefId === brief.id ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          ) : (
                            <Users className="mr-2 h-4 w-4" />
                          )}
                          <span className="truncate">{brief.writerName}</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-56">
                        <DropdownMenuLabel>Workspace Members</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        {members.filter(m => m.role === 'writer' || m.role === 'admin' || m.role === 'owner').map(member => (
                          <DropdownMenuItem
                            key={member.userId}
                            onSelect={() => onAssignBrief({ blogId: brief.id, newUserId: member.userId, newWriterName: member.email })}
                            disabled={isAssigningBrief}
                          >
                            {member.email}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </CardFooter>
              </Card>
            );
          })
        ) : (
          blogs.map((blog) => {
            const isApprovedForCompliance = columnId === 'approvedForCompliance';
            const isReadyToPublish = columnId === 'compliant';
            
            let reviewLink = `/dashboard/blogs/${blog.id}?workspaceView=true&workspaceId=${workspaceId}`;
            let reviewLinkText = 'Review / Edit';
            
            if (isApprovedForCompliance) {
              reviewLink = `/dashboard/blogs/${blog.id}?view=compliance&workspaceId=${workspaceId}`;
              reviewLinkText = 'Start Compliance Review';
            } else if (columnId === 'compliant' || columnId === 'published' || columnId === 'nonCompliant' || blog.reviewStatus === 'approved' || blog.reviewStatus === 'rejected' ) {
              reviewLinkText = 'View Details';
            }

            return (
              <Card key={blog.id} className="shadow-lg bg-background">
                <CardHeader className="pb-3">
                  <CardTitle className="font-headline text-md line-clamp-2">{blog.title}</CardTitle>
                  <CardDescription className="text-xs space-y-0.5">
                    <span>By: {blog.writerName}</span> <br />
                    <span>Last Updated: {formatWorkspaceBlogDate(blog.updatedAt)}</span> <br />
                    <div className='flex flex-wrap gap-1 items-center'>
                      <span>
                        Status: <Badge variant={getReviewStatusBadgeVariant(blog.reviewStatus)} className="capitalize ml-1 text-xs px-1.5 py-0.5">{blog.reviewStatus?.replace('inReview', 'In Review') || 'Draft'}</Badge>
                      </span>
                      {typeof blog.authenticityScore === 'number' && (
                          <span>
                              AI Score: <Badge variant="secondary" className="ml-1 text-xs px-1.5 py-0.5">{blog.authenticityScore}%</Badge>
                          </span>
                      )}
                    </div>
                    {(blog.reviewStatus === 'approved' || blog.reviewStatus === 'rejected') && blog.reviewerName && (
                      <span className="block text-xs text-muted-foreground mt-0.5">
                        {blog.reviewStatus === 'approved' ? 'Approved' : 'Rejected'} by: {blog.reviewerName}
                      </span>
                    )}
                    {blog.reviewStatus === 'approved' && blog.complianceStatus && (
                      <span className="block mt-0.5">
                          Compliance: <Badge variant={getComplianceStatusBadgeVariant(blog.complianceStatus)} className="capitalize ml-1 text-xs px-1.5 py-0.5">{blog.complianceStatus.replace('needsManualReview', 'Needs Review')}</Badge>
                          {blog.complianceOfficerName && (blog.complianceStatus === 'compliant' || blog.complianceStatus === 'nonCompliant') && (
                              <span className="block text-xs text-muted-foreground">Finalized by: {blog.complianceOfficerName}</span>
                          )}
                      </span>
                    )}
                    {blog.complianceStatus === 'nonCompliant' && blog.complianceRejectionReason && (
                      <div className="mt-1 p-1.5 text-xs bg-destructive/10 text-destructive rounded-md border border-destructive/20 flex items-start gap-1.5">
                          <AlertCircle className="h-3.5 w-3.5 flex-shrink-0 mt-px" />
                          <span>Compliance Rejection: {blog.complianceRejectionReason}</span>
                      </div>
                    )}
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-0 pb-3">
                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {createWorkspaceBlogSnippet(blog.contentHtml, 80)}
                  </p>
                </CardContent>
                <CardFooter className="pt-0 pb-3 flex justify-end gap-2">
                  {isReadyToPublish && onPublish && (
                    <Button
                      variant="default"
                      size="sm"
                      className="bg-green-600 hover:bg-green-700"
                      onClick={() => onPublish(blog)}
                      disabled={isPublishing}
                    >
                      {isPublishing && publishingBlogId === blog.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Rocket className="mr-2 h-4 w-4" />}
                      Publish
                    </Button>
                  )}
                  <Button variant="outline" size="sm" asChild>
                    <Link href={reviewLink}>
                      <Eye className="mr-2 h-4 w-4" />
                      {reviewLinkText}
                    </Link>
                  </Button>
                </CardFooter>
              </Card>
            );
          })
        )}
      </CardContent>
    </Card>
  );
};

const briefSchema = z.object({
  title: z.string().min(10, "Title must be at least 10 characters."),
  primaryKeyword: z.string().min(2, "Primary keyword is required."),
  secondaryKeyword: z.string().min(2, "Secondary keyword is required."),
  targetWordCount: z.coerce.number().min(100, "Target word count must be at least 100."),
  blogStructure: z.string().optional(),
  dueDate: z.date({
    required_error: "A due date is required.",
  }),
});

type BriefFormValues = z.infer<typeof briefSchema>;

function CreateBriefDialog({ open, onOpenChange, workspaceId }: { open: boolean, onOpenChange: (open: boolean) => void, workspaceId: string }) {
    const { user } = useAuth();
    const { toast } = useToast();
    const queryClient = useQueryClient();
    const form = useForm<BriefFormValues>({
        resolver: zodResolver(briefSchema),
        defaultValues: {
            title: '',
            primaryKeyword: '',
            secondaryKeyword: '',
            targetWordCount: 1000,
            blogStructure: '',
            dueDate: undefined,
        }
    });

    const { mutate: addBrief, isPending } = useMutation({
        mutationFn: (values: BriefFormValues) => {
            if (!user?.uid) throw new Error("User not authenticated.");
            const writerName = user.displayName || user.email;
            if (!writerName) {
                throw new Error("Could not identify user. Display name or email is missing.");
            }
            return createBlogBrief(workspaceId, user.uid, writerName, values);
        },
        onSuccess: () => {
            toast({ title: "Blog Brief Created" });
            queryClient.invalidateQueries({ queryKey: ['workspaceBlogs', workspaceId] });
            onOpenChange(false);
            form.reset();
        },
        onError: (error: Error) => {
            toast({ title: "Error", description: error.message, variant: "destructive" });
        }
    });

    const onSubmit = (values: BriefFormValues) => {
        addBrief(values);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>Create New Blog Brief</DialogTitle>
                    <DialogDescription>
                        Fill out the details for the new blog post you want to generate.
                    </DialogDescription>
                </DialogHeader>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                        <FormField control={form.control} name="title" render={({ field }) => (
                            <FormItem><FormLabel>Blog Title</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                        )} />
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <FormField control={form.control} name="primaryKeyword" render={({ field }) => (
                              <FormItem><FormLabel>Primary Keyword</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                          )} />
                          <FormField control={form.control} name="secondaryKeyword" render={({ field }) => (
                              <FormItem><FormLabel>Secondary Keyword</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                          )} />
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <FormField control={form.control} name="targetWordCount" render={({ field }) => (
                              <FormItem><FormLabel>Target Word Count</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                          )} />
                           <FormField
                                control={form.control}
                                name="dueDate"
                                render={({ field }) => (
                                    <FormItem className="flex flex-col">
                                    <FormLabel>Due Date</FormLabel>
                                    <Popover>
                                        <PopoverTrigger asChild>
                                        <FormControl>
                                            <Button
                                            variant={"outline"}
                                            className={cn(
                                                "w-full pl-3 text-left font-normal",
                                                !field.value && "text-muted-foreground"
                                            )}
                                            >
                                            {field.value ? (
                                                format(field.value, "PPP")
                                            ) : (
                                                <span>Pick a date</span>
                                            )}
                                            <CalendarIconLucide className="ml-auto h-4 w-4 opacity-50" />
                                            </Button>
                                        </FormControl>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-auto p-0" align="start">
                                        <Calendar
                                            mode="single"
                                            selected={field.value}
                                            onSelect={field.onChange}
                                            disabled={(date) =>
                                                date < new Date(new Date().setHours(0,0,0,0))
                                            }
                                            initialFocus
                                        />
                                        </PopoverContent>
                                    </Popover>
                                    <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>
                        <FormField control={form.control} name="blogStructure" render={({ field }) => (
                            <FormItem><FormLabel>Blog Structure (Optional)</FormLabel><FormControl><Textarea rows={5} placeholder="H1: Main Title&#x0a;H2: Subheading 1&#x0a;H3: Point A" {...field} /></FormControl><FormMessage /></FormItem>
                        )} />
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>Cancel</Button>
                            <Button type="submit" disabled={isPending}>
                                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Create Brief
                            </Button>
                        </DialogFooter>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
}


export default function WorkspaceDetailPage() {
  const params = useParams();
  const router = useRouter();
  const workspaceId = params.workspaceId as string;
  const { user, userRole, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [generatedLinkRole, setGeneratedLinkRole] = useState<WorkspaceMemberRole | null>(null);
  const [isGeneratingLink, setIsGeneratingLink] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState<WorkspaceMember | null>(null);
  const [blogToPublish, setBlogToPublish] = useState<WorkspaceBlogDocument | null>(null);
  const [publishUrl, setPublishUrl] = useState('');
  const [isBriefDialogOpen, setIsBriefDialogOpen] = useState(false);
  const [assigningBriefId, setAssigningBriefId] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && userRole && ![ROLES.ADMIN, ROLES.REVIEWER, ROLES.COMPLIANCE, ROLES.WRITER].includes(userRole)) {
      toast({ title: "Access Denied", description: "You do not have permission to view this workspace.", variant: "destructive" });
      router.replace('/dashboard');
    }
  }, [userRole, authLoading, router, toast]);

  const { data: workspace, isLoading: workspaceLoading, error: workspaceError } = useQuery<Workspace | null, Error>({
    queryKey: ['workspace', workspaceId, user?.uid],
    queryFn: () => {
      if (!user?.uid) throw new Error("User not authenticated.");
      if (!workspaceId) throw new Error("Workspace ID is missing.");
      return getWorkspaceByIdForUser(workspaceId, user.uid);
    },
    enabled: !!user && !authLoading && !!workspaceId,
  });

  const { data: members, isLoading: membersLoading, error: membersError } = useQuery<WorkspaceMember[], Error>({
    queryKey: ['workspaceMembers', workspaceId],
    queryFn: () => {
      if (!workspaceId) throw new Error("Workspace ID is missing.");
      return getWorkspaceMembers(workspaceId);
    },
    enabled: !!workspaceId && !!user && !authLoading,
  });

  const { data: sharedBlogs, isLoading: sharedBlogsLoading, error: sharedBlogsError } = useQuery<WorkspaceBlogDocument[], Error>({
    queryKey: ['workspaceBlogs', workspaceId],
    queryFn: () => {
      if (!workspaceId) throw new Error("Workspace ID is missing.");
      return getWorkspaceBlogs(workspaceId);
    },
    enabled: !!workspaceId && !!user && !authLoading,
  });

  const uniqueMembers = useMemo(() => {
    if (!members) return [];
    const memberMap = new Map<string, WorkspaceMember>();
    const rolePriority: WorkspaceMemberRole[] = ['owner', 'admin', 'compliance', 'reviewer', 'writer', 'editor', 'member'];
    
    members.forEach(member => {
        const existing = memberMap.get(member.userId);
        if (!existing || rolePriority.indexOf(member.role) < rolePriority.indexOf(existing.role)) {
            memberMap.set(member.userId, member);
        }
    });
    return Array.from(memberMap.values());
  }, [members]);

  const { mutate: generateTokenMutation, isPending: isGeneratingTokenMutation } = useMutation({
    mutationFn: async (roleToAssign: WorkspaceMemberRole) => {
      if (!workspaceId || !user?.uid) throw new Error("Workspace or user ID is missing.");
      if (!roleToAssign || !['reviewer', 'compliance', 'editor', 'member', 'writer'].includes(roleToAssign)) {
        throw new Error("A valid role (reviewer, compliance, editor, member, writer) must be specified for the invite link.");
      }
      return generateWorkspaceInvitationToken(workspaceId, user.uid, roleToAssign);
    },
    onSuccess: (token, roleToAssign) => {
      const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || window.location.origin;
      const fullInviteLink = `${baseUrl}/dashboard?inviteToken=${token}`;
      setInviteLink(fullInviteLink);
      setGeneratedLinkRole(roleToAssign);
      toast({ title: `${roleToAssign.charAt(0).toUpperCase() + roleToAssign.slice(1)} Invite Link Generated`, description: "You can now copy and share the link." });
    },
    onError: (error: Error) => {
      toast({ title: "Link Generation Failed", description: error.message, variant: "destructive" });
      setInviteLink(null);
      setGeneratedLinkRole(null);
    },
    onSettled: () => {
      setIsGeneratingLink(false);
    }
  });

  const { mutate: performRemoveMember, isPending: isRemovingMember } = useMutation({
    mutationFn: async (memberDocId: string) => {
      if (!workspaceId || !user?.uid) throw new Error("Workspace or user ID is missing for removal.");
      return removeWorkspaceMember(workspaceId, memberDocId, user.uid);
    },
    onSuccess: (_, memberDocId) => {
      toast({ title: "Member Removed", description: "The member has been removed from the workspace." });
      queryClient.invalidateQueries({ queryKey: ['workspaceMembers', workspaceId] });
      setMemberToRemove(null);
    },
    onError: (error: Error) => {
      toast({ title: "Removal Failed", description: error.message, variant: "destructive" });
    },
  });

    const { mutate: changeMemberRole, isPending: isChangingRole } = useMutation({
    mutationFn: (data: { memberDocId: string, newRole: WorkspaceMemberRole }) => {
      if (!workspaceId || !user?.uid) throw new Error("Missing required data for role change.");
      return updateWorkspaceMemberRole(workspaceId, data.memberDocId, data.newRole, user.uid);
    },
    onSuccess: (_, data) => {
      queryClient.invalidateQueries({ queryKey: ['workspaceMembers', workspaceId] });
      toast({ title: "Role Updated", description: `Member role has been changed to ${data.newRole}.` });
    },
    onError: (error: Error) => {
      toast({ title: "Role Change Failed", description: error.message, variant: "destructive" });
    },
  });

  const { mutate: assignBrief, isPending: isAssigningBrief } = useMutation({
    mutationFn: async (data: { blogId: string; newUserId: string; newWriterName: string }) => {
        setAssigningBriefId(data.blogId);
        return assignBriefToWriter(data.blogId, data.newUserId, data.newWriterName);
    },
    onSuccess: () => {
        toast({ title: "Brief Assigned", description: "The brief has been assigned to the writer." });
        queryClient.invalidateQueries({ queryKey: ['workspaceBlogs', workspaceId] });
    },
    onError: (error: Error) => {
        toast({ title: "Assignment Failed", description: error.message, variant: "destructive" });
    },
    onSettled: () => {
        setAssigningBriefId(null);
    }
  });

  const { mutate: performPublish, isPending: isPublishing, variables: publishingVariables } = useMutation({
    mutationFn: ({ blogId, blogUrl }: { blogId: string; blogUrl: string }) => {
        if (!user?.uid) throw new Error("User not authenticated.");
        try {
          new URL(blogUrl);
        } catch (_) {
          throw new Error("Please enter a valid URL.");
        }
        return publishBlog(blogId, user.uid, blogUrl);
    },
    onSuccess: () => {
        toast({ title: "Blog Published!", description: "The blog has been marked as published." });
        queryClient.invalidateQueries({ queryKey: ['workspaceBlogs', workspaceId] });
        setBlogToPublish(null);
        setPublishUrl('');
    },
    onError: (error: Error) => {
        toast({ title: "Publish Failed", description: error.message, variant: "destructive" });
    }
  });

  const handleOpenPublishDialog = (blog: WorkspaceBlogDocument) => {
    setBlogToPublish(blog);
    setPublishUrl(blog.blogUrl || '');
  };

  const handleConfirmPublish = () => {
      if (blogToPublish) {
          performPublish({ blogId: blogToPublish.id, blogUrl: publishUrl });
      }
  };

  const handleGenerateInviteLink = (roleToAssign: WorkspaceMemberRole) => {
    setIsGeneratingLink(true);
    setInviteLink(null);
    setGeneratedLinkRole(null);
    if (user && user.uid && workspaceId) {
      generateTokenMutation(roleToAssign);
    } else {
      toast({ title: "Error", description: "Cannot generate link: User or Workspace ID missing.", variant: "destructive" });
      setIsGeneratingLink(false);
    }
  };

  const handleCopyInviteLink = () => {
    if (inviteLink) {
      navigator.clipboard.writeText(inviteLink);
      toast({ title: "Link Copied!", description: "Invite link copied to clipboard." });
    }
  };

  const handleConfirmRemoveMember = () => {
    if (memberToRemove) {
      performRemoveMember(memberToRemove.id);
    }
  };

  const { categorizedBlogs, briefStatusMap } = useMemo(() => {
    const initialCategorized = { briefs: [], needsAction: [], approvedForCompliance: [], compliant: [], published: [], rejected: [], nonCompliant: [] };
    if (!sharedBlogs) {
      return { categorizedBlogs: initialCategorized, briefStatusMap: new Map() };
    }
    
    const briefs: WorkspaceBlogDocument[] = [];
    const needsAction: WorkspaceBlogDocument[] = [];
    const approvedForCompliance: WorkspaceBlogDocument[] = [];
    const compliant: WorkspaceBlogDocument[] = [];
    const published: WorkspaceBlogDocument[] = [];
    const rejected: WorkspaceBlogDocument[] = [];
    const nonCompliant: WorkspaceBlogDocument[] = [];

    const statusMap = new Map<string, { status: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }>();

    const generatedBlogs = sharedBlogs.filter(b => b.reviewStatus !== 'brief' && b.briefId);
    for (const blog of generatedBlogs) {
        if(blog.briefId) {
            if (blog.complianceStatus === 'published') {
                statusMap.set(blog.briefId, {status: 'Published', variant: 'default'});
            } else if (blog.complianceStatus === 'compliant') {
                statusMap.set(blog.briefId, {status: 'Compliant', variant: 'default'});
            } else if (blog.complianceStatus === 'nonCompliant') {
                statusMap.set(blog.briefId, {status: 'Non-Compliant', variant: 'destructive'});
            } else if (blog.reviewStatus === 'rejected') {
                statusMap.set(blog.briefId, {status: 'Rejected', variant: 'destructive'});
            } else if (blog.reviewStatus === 'approved') {
                statusMap.set(blog.briefId, {status: 'Approved', variant: 'secondary'});
            } else if (blog.reviewStatus === 'inReview') {
                statusMap.set(blog.briefId, {status: 'In Review', variant: 'secondary'});
            }
        }
    }

    sharedBlogs.forEach(blog => {
      if (blog.reviewStatus === 'brief') {
        briefs.push(blog);
      } else if (blog.reviewStatus === 'rejected') {
        rejected.push(blog);
      } else if (blog.complianceStatus === 'nonCompliant') {
        nonCompliant.push(blog);
      } else if (blog.complianceStatus === 'published') {
        published.push(blog);
      } else if (blog.complianceStatus === 'compliant') {
        compliant.push(blog);
      } else if (blog.reviewStatus === 'approved') {
        approvedForCompliance.push(blog);
      } else {
        needsAction.push(blog);
      }
    });

    const categories = {
        briefs,
        needsAction,
        approvedForCompliance,
        compliant,
        published,
        rejected,
        nonCompliant,
    };

    return { 
      categorizedBlogs: categories,
      briefStatusMap: statusMap
    };
  }, [sharedBlogs]);


  if (authLoading || (userRole && ![ROLES.ADMIN, ROLES.REVIEWER, ROLES.COMPLIANCE, ROLES.WRITER].includes(userRole))) {
    return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }
  
  const isLoadingData = workspaceLoading || membersLoading || sharedBlogsLoading;
  if (isLoadingData) {
      return (
        <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
        </div>
      );
  }


  if (workspaceError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Error Loading Workspace</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-destructive">{workspaceError.message}</p>
          <Button variant="link" asChild className="mt-2">
            <Link href="/dashboard/workspaces">Go back to Workspaces</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!workspace) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Workspace Not Found</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">This workspace could not be found or you do not have access.</p>
          <Button variant="link" asChild className="mt-2">
            <Link href="/dashboard/workspaces">Go back to Workspaces</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }
  
  const actualIsGenerating = isGeneratingLink || isGeneratingTokenMutation;
  const isOwner = user?.uid === workspace.ownerId;
  const availableRoles: WorkspaceMemberRole[] = ['writer', 'reviewer', 'compliance', 'admin', 'owner'];


  return (
    <AlertDialog open={!!memberToRemove} onOpenChange={(open) => !open && setMemberToRemove(null)}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/dashboard/workspaces">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to All Workspaces
            </Link>
          </Button>
           <Button onClick={() => setIsBriefDialogOpen(true)}>
              <PlusCircle className="mr-2 h-4 w-4" /> Create Brief
            </Button>
        </div>


        <Card className="shadow-lg overflow-hidden">
          <CardHeader className="border-b">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <CardTitle className="font-headline text-2xl">{workspace.name}</CardTitle>
              {isOwner && (
                <Button variant="outline" size="sm" disabled>
                  <Settings className="mr-2 h-4 w-4" />
                  Workspace Settings
                </Button>
              )}
            </div>
            <CardDescription>Review and manage blogs shared within this workspace.</CardDescription>
          </CardHeader>
          
          <div className="p-0">
            <section className="bg-background">
              {sharedBlogsLoading && <div className="flex justify-center p-6"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>}
              {sharedBlogsError && <Alert variant="destructive" className="m-4"><AlertTitle>Error Loading Blogs</AlertTitle><AlertDescription>{sharedBlogsError.message}</AlertDescription></Alert>}
              
              {!sharedBlogsLoading && !sharedBlogsError && (
                <div className="flex gap-4 p-4 overflow-x-auto">
                  <WorkspaceKanbanColumn 
                    title="Blog Brief" 
                    icon={ClipboardList} 
                    blogs={categorizedBlogs.briefs} 
                    workspaceId={workspaceId} 
                    columnId="brief" 
                    onOpenCreateBrief={() => setIsBriefDialogOpen(true)} 
                    briefStatusMap={briefStatusMap} 
                    members={uniqueMembers} 
                    onAssignBrief={assignBrief}
                    isAssigningBrief={isAssigningBrief}
                    assigningBriefId={assigningBriefId}
                  />
                  <WorkspaceKanbanColumn title="In review" icon={FileEdit} blogs={categorizedBlogs.needsAction} workspaceId={workspaceId} columnId="needsAction" />
                  <WorkspaceKanbanColumn title="In Compliance review" icon={ThumbsUp} blogs={categorizedBlogs.approvedForCompliance} workspaceId={workspaceId} columnId="approvedForCompliance" />
                  <WorkspaceKanbanColumn title="Approved (Compliant)" icon={ShieldCheck} blogs={categorizedBlogs.compliant} workspaceId={workspaceId} columnId="compliant" onPublish={handleOpenPublishDialog} isPublishing={isPublishing} publishingBlogId={publishingVariables?.blogId} />
                  <WorkspaceKanbanColumn title="Published" icon={Rocket} blogs={categorizedBlogs.published} workspaceId={workspaceId} columnId="published" />
                  <WorkspaceKanbanColumn title="Review Rejected" icon={ThumbsDown} blogs={categorizedBlogs.rejected} workspaceId={workspaceId} columnId="rejected" />
                  <WorkspaceKanbanColumn title="Disapproved (Non-Compliant)" icon={ShieldX} blogs={categorizedBlogs.nonCompliant} workspaceId={workspaceId} columnId="nonCompliant" />
                </div>
              )}
               {!sharedBlogsLoading && !sharedBlogsError && (!sharedBlogs || sharedBlogs.length === 0) && (
                 <div className="p-6 text-center text-muted-foreground">
                    No blogs have been shared to this workspace for review yet.
                 </div>
               )}
            </section>
            
            {(sharedBlogs && sharedBlogs.length < 3) && <div className="min-h-[100px]" />}


            <div className="p-4 space-y-8 border-t">
              <section>
                <h2 className="text-xl font-semibold mb-3 flex items-center gap-2">
                  <Users className="h-5 w-5 text-primary" /> Members
                </h2>
                {membersLoading && <div className="flex justify-center py-4"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>}
                {membersError && <Alert variant="destructive"><AlertTitle>Error Loading Members</AlertTitle><AlertDescription>{membersError.message}</AlertDescription></Alert>}
                {uniqueMembers && uniqueMembers.length > 0 && (
                  <Card className="bg-muted/30">
                    <CardContent className="p-0">
                      <ul className="divide-y divide-border">
                        {uniqueMembers.map((member) => (
                          <li key={member.id} className="flex items-center justify-between p-3 sm:p-4">
                            <div>
                              <p className="text-sm font-medium">{member.email}</p>
                              <p className="text-xs text-muted-foreground capitalize">{member.role}</p>
                            </div>
                            {isOwner && user?.uid !== member.userId && (
                              <div className="flex items-center gap-2">
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="sm" disabled={isChangingRole}>
                                      <ChevronsUpDown className="h-4 w-4 mr-1" />
                                      Manage Role
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuLabel>Change Role</DropdownMenuLabel>
                                    <DropdownMenuSeparator />
                                    {availableRoles.map(role => (
                                      <DropdownMenuItem
                                        key={role}
                                        onClick={() => changeMemberRole({ memberDocId: member.id, newRole: role })}
                                        disabled={member.role === role || isChangingRole}
                                        className="capitalize"
                                      >
                                        <UserRoundCog className="mr-2 h-4 w-4" />
                                        <span>{role}</span>
                                      </DropdownMenuItem>
                                    ))}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                                <Button variant="ghost" size="icon" onClick={() => setMemberToRemove(member)} disabled={isRemovingMember && memberToRemove?.id === member.id}>
                                  {isRemovingMember && memberToRemove?.id === member.id ? <Loader2 className="h-4 w-4 animate-spin"/> : <UserX className="h-4 w-4 text-destructive" />}
                                  <span className="sr-only">Remove member</span>
                                </Button>
                              </div>
                            )}
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                )}
                {uniqueMembers && uniqueMembers.length === 0 && !membersLoading && (
                  <Card className="bg-muted/30">
                    <CardContent className="p-4 text-center">
                      <p className="text-sm text-muted-foreground">No other members in this workspace yet.</p>
                    </CardContent>
                  </Card>
                )}
              </section>

              {isOwner && (
                <section>
                  <h2 className="text-xl font-semibold mb-3 flex items-center gap-2">
                    <LinkIcon className="h-5 w-5 text-primary" /> Invite Collaborators
                  </h2>
                  <Card className="bg-muted/30">
                    <CardContent className="p-4 space-y-4">
                      <div className="flex flex-col sm:flex-row gap-2">
                        <Button onClick={() => handleGenerateInviteLink('writer')} disabled={actualIsGenerating} className="flex-1">
                          {actualIsGenerating && generatedLinkRole !== 'writer' ? <Share2 className="mr-2 h-4 w-4" /> : (actualIsGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PenSquare className="mr-2 h-4 w-4" />) }
                          Generate Writer Invite
                        </Button>
                        <Button onClick={() => handleGenerateInviteLink('reviewer')} disabled={actualIsGenerating} className="flex-1">
                          {actualIsGenerating && generatedLinkRole !== 'reviewer' ? <Share2 className="mr-2 h-4 w-4" /> : (actualIsGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <UserCheck className="mr-2 h-4 w-4" />) }
                          Generate Reviewer Invite
                        </Button>
                        <Button onClick={() => handleGenerateInviteLink('compliance')} disabled={actualIsGenerating} className="flex-1">
                         {actualIsGenerating && generatedLinkRole !== 'compliance' ? <Share2 className="mr-2 h-4 w-4" /> : (actualIsGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <UserCog className="mr-2 h-4 w-4" />) }
                          Generate Compliance Invite
                        </Button>
                      </div>
                      {inviteLink && generatedLinkRole && (
                        <div className="space-y-2 pt-2">
                           <p className="text-sm text-muted-foreground">
                            Share this <span className="font-semibold capitalize">{generatedLinkRole}</span> invite link:
                          </p>
                          <div className="flex items-center gap-2">
                            <Input value={inviteLink} readOnly className="flex-grow bg-background" />
                            <Button onClick={handleCopyInviteLink} variant="outline" size="icon" aria-label="Copy invite link">
                              <Copy className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      )}
                       {(isGeneratingLink || isGeneratingTokenMutation) && !inviteLink && (
                        <p className="text-xs text-muted-foreground text-center pt-2">Generating link...</p>
                      )}
                    </CardContent>
                  </Card>
                </section>
              )}
            </div>
          </div>
        </Card>
      </div>

      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove Member</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to remove <span className="font-semibold">{memberToRemove?.email}</span> from this workspace? They will lose access to all shared content. This action cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isRemovingMember}>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleConfirmRemoveMember} disabled={isRemovingMember} className="bg-destructive hover:bg-destructive/90">
            {isRemovingMember && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Remove Member
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>

      <Dialog open={!!blogToPublish} onOpenChange={(isOpen) => !isOpen && setBlogToPublish(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Publish Blog: "{blogToPublish?.title}"</DialogTitle>
            <DialogDescription>
              Please provide the final public URL for this blog post. This action will mark the blog as published.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-2">
            <Label htmlFor="publishUrl">Blog URL</Label>
            <Input
                id="publishUrl"
                value={publishUrl}
                onChange={(e) => setPublishUrl(e.target.value)}
                placeholder="https://example.com/blog/your-post-title"
                disabled={isPublishing}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBlogToPublish(null)} disabled={isPublishing}>Cancel</Button>
            <Button onClick={handleConfirmPublish} disabled={isPublishing || !publishUrl}>
                {isPublishing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Confirm & Publish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <CreateBriefDialog open={isBriefDialogOpen} onOpenChange={setIsBriefDialogOpen} workspaceId={workspaceId} />
    </AlertDialog>
  );
}
