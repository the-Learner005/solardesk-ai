// The AI assistant: speak or type to make quotations (English or Urdu).
// Not built yet: this page shows what it will do. The microphone is the same
// round button as the middle of the phone tab bar.

import { AudioLines, FileCheck2, Package, UserRoundSearch } from 'lucide-react'
import { PageHeader } from '@/components/page-parts'
import { Badge } from '@/components/ui/badge'
import { t } from '@/i18n'

export function AssistantPage() {
  const examples = [
    { text: t('assistant.examples.english'), lang: 'en', dir: 'ltr' },
    { text: t('assistant.examples.romanUrdu'), lang: 'ur-Latn', dir: 'ltr' },
    { text: t('assistant.examples.urdu'), lang: 'ur', dir: 'rtl' },
  ] as const
  const steps = [
    { icon: UserRoundSearch, text: t('assistant.steps.client') },
    { icon: Package, text: t('assistant.steps.products') },
    { icon: FileCheck2, text: t('assistant.steps.draft') },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('assistant.title')} text={t('assistant.text')} />

      <section className="flex flex-col items-center gap-4 rounded-2xl border border-border bg-card px-5 py-8 text-center">
        <span aria-hidden className="assistant-orb flex size-24 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <AudioLines className="size-10" />
        </span>
        <Badge variant="secondary">{t('assistant.comingSoon')}</Badge>
        <p className="max-w-sm text-sm text-muted-foreground">{t('assistant.soonText')}</p>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-medium">{t('assistant.examplesTitle')}</h2>
          <ul className="flex flex-col gap-2">
            {examples.map((example) => (
              <li
                key={example.lang}
                lang={example.lang}
                dir={example.dir}
                className="rounded-2xl rounded-ss-sm border border-border bg-card px-4 py-3 text-sm"
              >
                {example.text}
              </li>
            ))}
          </ul>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-medium">{t('assistant.stepsTitle')}</h2>
          <ol className="flex flex-col gap-2">
            {steps.map((step) => (
              <li key={step.text} className="flex items-start gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm">
                <step.icon className="mt-0.5 size-4 shrink-0 text-link" />
                {step.text}
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  )
}
