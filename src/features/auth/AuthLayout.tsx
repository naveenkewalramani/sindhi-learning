import type { ReactNode } from 'react'
import { Link } from 'react-router'

export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="auth">
      <Link to="/" className="auth__brand" lang="sd-Arab" dir="rtl">
        سنڌي
      </Link>
      <section className="auth__card" aria-labelledby="auth-title">
        <h1 id="auth-title">{title}</h1>
        {children}
      </section>
    </main>
  )
}
