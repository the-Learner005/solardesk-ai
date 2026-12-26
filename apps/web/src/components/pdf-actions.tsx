import { Download, Loader2, Printer, Share2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { t } from '@/i18n'
import { apiFile } from '@/lib/api'
import { canShareFiles, downloadFile, openPdf, shareFile } from '@/lib/pdf'

const BIG = 'h-12 md:h-9'

/**
 * Download, Share (phones that support it, e.g. to WhatsApp) and Print.
 * The PDF is made by the server, so it looks the same on every device.
 */
export function PdfActions({ path, fileName, title }: { path: string; fileName: string; title: string }) {
  const [busy, setBusy] = useState<'download' | 'share' | 'print' | null>(null)
  const sharing = canShareFiles()

  async function run(which: NonNullable<typeof busy>, action: () => Promise<void>) {
    if (busy) return
    setBusy(which)
    const waiting = setTimeout(() => toast.message(t('quotations.makingPdf')), 1500)
    try {
      await action()
    } catch (err) {
      toast.error((err as Error).message || t('quotations.pdfFailed'))
    } finally {
      clearTimeout(waiting)
      setBusy(null)
    }
  }

  const icon = (which: NonNullable<typeof busy>, Icon: typeof Download) =>
    busy === which ? <Loader2 className="animate-spin" /> : <Icon />

  return (
    <>
      {sharing ? (
        <Button
          variant="outline"
          className={BIG}
          disabled={busy !== null}
          onClick={() => run('share', async () => shareFile(await apiFile(path), fileName, title))}
        >
          {icon('share', Share2)} {t('quotations.share')}
        </Button>
      ) : null}
      <Button
        variant="outline"
        className={BIG}
        disabled={busy !== null}
        onClick={() => run('download', async () => downloadFile(await apiFile(path), fileName))}
      >
        {icon('download', Download)} {t('quotations.download')}
      </Button>
      <Button
        variant="outline"
        className={BIG}
        disabled={busy !== null}
        onClick={() =>
          run('print', async () => {
            if (!(await openPdf(path))) toast.error(t('quotations.popupBlocked'))
          })
        }
      >
        {icon('print', Printer)} {t('quotations.printPdf')}
      </Button>
    </>
  )
}
