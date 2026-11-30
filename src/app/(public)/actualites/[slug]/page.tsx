import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getPublicPost } from "@/lib/public-data";
import { dateFr } from "@/lib/format";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await getPublicPost((await params).slug);
  if (!post) return { title: "Actualité introuvable", robots: { index: false } };
  const url = `/actualites/${post.slug}`;
  return {
    title: post.title,
    description: post.excerpt ?? post.body.slice(0, 160),
    alternates: { canonical: url },
    openGraph: { type: "article", url, title: post.title, description: post.excerpt ?? undefined, publishedTime: post.publishedAt?.toISOString() },
  };
}

export default async function PostPage({ params }: Props) {
  const post = await getPublicPost((await params).slug);
  if (!post) notFound();
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <Link href="/actualites" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">
        <ArrowLeft className="size-4" /> Actualités
      </Link>
      <p className="mt-6 text-sm font-semibold text-accent-600">{dateFr(post.publishedAt, { day: "numeric", month: "long", year: "numeric" })}</p>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">{post.title}</h1>
      {post.excerpt ? <p className="mt-4 text-lg text-muted">{post.excerpt}</p> : null}
      <div className="prose-apecov mt-8">
        {post.body.split(/\n{2,}/).map((para, i) => (
          <p key={i}>{para}</p>
        ))}
      </div>
    </article>
  );
}
