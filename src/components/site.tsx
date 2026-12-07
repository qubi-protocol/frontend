import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';

const pages = [['/', 'Home'], ['/demo/', 'Demo'], ['/developers/', 'Developers']] as const;

function Brand({ footer = false }: { footer?: boolean }) {
  return (
    <Link className="brand" href="/" aria-label="qubi home">
      <Image unoptimized src="/assets/qubi-logo.png" alt="" width={footer ? 28 : 36} height={footer ? 28 : 36} />
      <span>qubi<span className="brand-period">.</span></span>
    </Link>
  );
}

export function PageFrame({ page, children }: { page: (typeof pages)[number][0]; children: ReactNode }) {
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-header">
        <div className="container header-inner">
          <Brand />
          <nav aria-label="Main navigation">
            {pages.map(([href, label]) => <Link key={href} href={href} aria-current={href === page ? 'page' : undefined}>{label}</Link>)}
          </nav>
          <a className="source-link" href="https://github.com/qubi-protocol">Source <span aria-hidden="true">↗</span></a>
        </div>
      </header>
      <main id="main" tabIndex={-1}>{children}</main>
      <footer className="site-footer">
        <div className="container footer-inner">
          <Brand footer />
          <nav aria-label="Source repositories">
            <a href="https://github.com/qubi-protocol/frontend">Frontend</a>
            <a href="https://github.com/qubi-protocol/backend">Backend API</a>
            <a href="https://github.com/qubi-protocol/protocol">Protocol</a>
            <a href="https://github.com/qubi-protocol/sdk">SDK</a>
          </nav>
        </div>
      </footer>
    </>
  );
}

export function ActionLink({ href, children, secondary = false }: { href: string; children: ReactNode; secondary?: boolean }) {
  const link = href.startsWith('/') ? <Link href={href}>{children}</Link> : <a href={href}>{children}</a>;
  return <Button asChild variant={secondary ? 'outline' : 'default'} className="h-auto min-h-11 rounded-lg px-3.5 py-2.5 text-center leading-tight whitespace-normal">{link}</Button>;
}

export function PageIntro({ label, title, description, children }: { label: string; title: string; description: string; children: ReactNode }) {
  return (
    <section className="page-banner container" aria-labelledby="page-title">
      <p className="eyebrow"><span className="tiny-dot" aria-hidden="true" />{label}</p>
      <h1 id="page-title">{title}<span className="brand-period">.</span></h1>
      <p className="lede">{description}</p>
      <div className="hero-actions">{children}</div>
    </section>
  );
}
