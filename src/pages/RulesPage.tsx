import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { MessageCircleQuestion } from 'lucide-react'
import { CopyLinkButton } from '../components/CopyLinkButton'
import { PublicTopNav } from '../components/PublicTopNav'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { RulesSection } from '../components/rules/RulesSection'
import { RULES_CONTACT, RULES_INTRO, RULES_SECTIONS, RULES_TITLE } from '../content/rules'

/** Public Rules & FAQ page at /rules. Copy lives in src/content/rules.ts. */
export function RulesPage() {
  const { hash } = useLocation()

  useDocumentTitle(RULES_TITLE)

  // A direct visit to /rules#section renders after the browser's own anchor scroll, so do it here
  useEffect(() => {
    if (!hash) return
    let id = hash.slice(1)
    try {
      id = decodeURIComponent(id)
    } catch {
      return // malformed escape in the URL: leave the page at the top
    }
    document.getElementById(id)?.scrollIntoView()
  }, [hash])

  return (
    <div className="min-h-screen bg-ground text-ink">
      <PublicTopNav />

      <nav aria-label="On this page" className="z-20 border-b border-line bg-ground sm:sticky sm:top-14">
        {/* Phones: the chips wrap onto rows instead of scrolling sideways out of sight */}
        <ul className="mx-auto flex max-w-3xl flex-wrap gap-2 px-4 py-2 sm:flex-nowrap sm:overflow-x-auto sm:px-6">
          {RULES_SECTIONS.map((s) => (
            <li key={s.id} className="shrink-0">
              <a
                href={`#${s.id}`}
                className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-3 text-sm text-ink-soft transition-colors hover:text-ink"
              >
                {s.shortTitle}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
        <header className="flex flex-col gap-3">
          <div className="flex items-start justify-between gap-4">
            <h1 className="text-4xl font-black tracking-tight text-ink [text-wrap:balance] sm:text-5xl">{RULES_TITLE}</h1>
            <CopyLinkButton url={`${window.location.origin}/rules`} label="Copy link" />
          </div>
          <p className="max-w-prose text-ink-soft">{RULES_INTRO}</p>
        </header>

        {RULES_SECTIONS.map((section) => (
          <RulesSection key={section.id} section={section} />
        ))}

        <aside className="flex items-start gap-3 rounded-xl border border-line bg-raised p-5">
          <MessageCircleQuestion className="mt-0.5 h-6 w-6 shrink-0 text-brand" aria-hidden="true" />
          <div>
            <p className="font-semibold text-ink">{RULES_CONTACT.title}</p>
            <p className="text-ink-soft">{RULES_CONTACT.text}</p>
          </div>
        </aside>
      </main>
    </div>
  )
}
