import { useId } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { appConfig } from '@/config/app-config'
import { t } from '@/i18n'

export function CityField({ value, onChange }: { value: string; onChange: (city: string) => void }) {
  const id = useId()
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Label htmlFor={id}>{t('fields.city')}</Label>
      <Input
        id={id}
        list={`${id}-list`}
        autoComplete="address-level2"
        placeholder={t('fields.cityPlaceholder')}
        className="h-12 md:h-10"
        maxLength={appConfig.limits.city}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required
      />
      <datalist id={`${id}-list`}>
        {appConfig.citySuggestions.map((city) => (
          <option key={city} value={city} />
        ))}
      </datalist>
    </div>
  )
}

export function AddressField({ value, onChange }: { value: string; onChange: (address: string) => void }) {
  const id = useId()
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{t('fields.companyAddress')}</Label>
      <Input
        id={id}
        autoComplete="street-address"
        placeholder={t('fields.companyAddressPlaceholder')}
        className="h-12 md:h-10"
        maxLength={appConfig.limits.address}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required
      />
    </div>
  )
}
