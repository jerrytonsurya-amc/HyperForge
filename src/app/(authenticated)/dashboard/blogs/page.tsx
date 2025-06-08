"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { PlusCircle } from "lucide-react";

// Mock data for now
const mockBlogs = [
  { id: "1", title: "My First AI Blog Post", snippet: "An introduction to AI blogging...", createdAt: new Date().toLocaleDateString(), writerName: "Current User" },
  { id: "2", title: "Advanced SEO with VisionX", snippet: "Deep dive into SEO strategies...", createdAt: new Date().toLocaleDateString(), writerName: "Current User" },
];

export default function MyBlogsPage() {
  // In a real app, you'd fetch this data from Firestore based on the authenticated user.
  const blogs = mockBlogs;

  const handleDelete = (blogId: string) => {
    // In a real app, you'd implement deletion logic here, possibly calling an API or server action.
    // For now, it just alerts.
    alert(`Delete functionality to be implemented for blog ID: ${blogId}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-headline font-semibold">My Blogs</h1>
          <p className="text-muted-foreground">Manage your saved blog posts.</p>
        </div>
        <Button asChild>
          <Link href="/dashboard"> {/* Link to AI Blog Writer to create new */}
            <PlusCircle className="mr-2 h-4 w-4" /> Create New Blog
          </Link>
        </Button>
      </div>

      {blogs.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-center">
            <p className="text-muted-foreground">You haven&apos;t saved any blogs yet.</p>
            <Button variant="link" asChild className="mt-2">
              <Link href="/dashboard">Start writing your first blog!</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {blogs.map((blog) => (
            <Card key={blog.id} className="shadow-lg">
              <CardHeader>
                <CardTitle className="font-headline text-lg">{blog.title}</CardTitle>
                <CardDescription className="text-xs">By {blog.writerName} on {blog.createdAt}</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground line-clamp-3">{blog.snippet}</p>
              </CardContent>
              <CardContent className="flex justify-end gap-2">
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/dashboard/blogs/${blog.id}`}>Edit</Link>
                </Button>
                <Button variant="destructive" size="sm" onClick={() => handleDelete(blog.id)}>
                  Delete
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
