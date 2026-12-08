/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { PublicLayout } from '@/components/PublicLayout';
import { Button } from '@/components/ui/core';
import { Credit, Seal } from '@/components/ui/domain';

export default function NotFound() {
  return (
    <PublicLayout>
      <div className="page-wrap flex flex-col items-center py-24 text-center">
        <Seal word="404" size={112} tone="waiting" ring="KOSHA · NOT FOUND · KOSHA · NOT FOUND ·" />
        <h1 className="mt-6 text-display text-ink">This page has no mandate</h1>
        <p className="mt-2 max-w-[48ch] text-body text-ink-2">The link may be old, or the page may never have existed. Nothing was charged, and no agent was harmed.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link to="/"><Button variant="primary"><ArrowLeft className="h-4 w-4" aria-hidden /> Back to the landing page</Button></Link>
          <Link to="/app"><Button>Open the workspace</Button></Link>
          <Link to="/docs"><Button variant="ghost">Read the docs</Button></Link>
        </div>
        <div className="mt-10"><Credit /></div>
      </div>
    </PublicLayout>
  );
}
