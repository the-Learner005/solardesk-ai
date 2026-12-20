import { useId } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

// Suggestions only: any city can be typed. They keep the spelling the same, so
// companies can be counted by city.
// prettier-ignore
const CITIES = [
  'Abbottabad', 'Bahawalpur', 'Dera Ghazi Khan', 'Faisalabad', 'Gujranwala', 'Gujrat', 'Hyderabad',
  'Islamabad', 'Jhang', 'Jhelum', 'Karachi', 'Kasur', 'Lahore', 'Larkana', 'Mardan', 'Mirpur',
  'Multan', 'Muzaffarabad', 'Okara', 'Peshawar', 'Quetta', 'Rahim Yar Khan', 'Rawalpindi',
  'Sahiwal', 'Sargodha', 'Sheikhupura', 'Sialkot', 'Sukkur', 'Swat', 'Wah Cantt',
]

export function CityField({ value, onChange }: { value: string; onChange: (city: string) => void }) {
  const id = useId()
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Label htmlFor={id}>City</Label>
      <Input
        id={id}
        list={`${id}-list`}
        autoComplete="address-level2"
        placeholder="Lahore"
        className="h-10"
        maxLength={80}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required
      />
      <datalist id={`${id}-list`}>
        {CITIES.map((city) => (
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
      <Label htmlFor={id}>Company address</Label>
      <Input
        id={id}
        autoComplete="street-address"
        placeholder="Office 12, Main Boulevard, Gulberg"
        className="h-10"
        maxLength={250}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required
      />
    </div>
  )
}
