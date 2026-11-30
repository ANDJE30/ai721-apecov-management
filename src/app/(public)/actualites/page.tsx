import type { Metadata } from "next";
import Link from "next/link";
import { Pin } from "lucide-react";
import { getPublicPosts } from "@/lib/public-data";
import { dateFr } from "@/lib/format";

export const metadata: Metadata = { title: "Actualités", description: "Annonces du Bureau exécutif et nouvelles de l'APECOV, association du personnel du Collège Vogt de Yaoundé.", alternates: { canonical: "/actualites" } };

export default async function NewsPage() {
  const posts = await getPublicPosts(50);
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Actualités</h1>
      <p className="mt-2 text-muted">Annonces du Bureau exécutif et vie de l&apos;association.</p>
      <div className="mt-8 space-y-4">
        {posts.length === 0 ? <p className="text-muted">Aucune actualité publiée.</p> : null}
        {posts.map((p) => (
          <Link key={p.id} href={`/actualites/${p.slug}`} className="card group block p-6 transition hover:border-brand-300">
            <div className="flex items-center gap-2 text-xs font-semibold text-accent-600">
              {p.pinned ? <Pin className="size-3.5" /> : null}
              {dateFr(p.publishedAt, { day: "numeric", month: "long", year: "numeric" })}
            </div>
            <h2 className="mt-1.5 text-xl font-bold group-hover:text-brand-700 dark:group-hover:text-brand-300">{p.title}</h2>
            {p.excerpt ? <p className="mt-2 text-muted">{p.excerpt}</p> : null}
          </Link>
        ))}
      </div>
    </div>
  );
}
