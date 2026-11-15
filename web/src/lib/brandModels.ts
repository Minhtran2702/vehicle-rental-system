/** Tên dòng xe ví dụ theo từng hãng, hiện gợi ý ở ô Model khi chọn hãng. */
export const BRAND_MODELS: Record<string, string[]> = {
  'Toyota': ['Vios', 'Camry', 'Corolla Cross', 'Fortuner', 'Innova'],
  'Honda': ['City', 'Civic', 'CR-V', 'HR-V', 'Accord'],
  'Mazda': ['Mazda3', 'CX-5', 'CX-8', 'Mazda2'],
  'Hyundai': ['Accent', 'Grand i10', 'Creta', 'Santa Fe', 'Tucson'],
  'Kia': ['Morning', 'Seltos', 'Sonet', 'Carnival', 'K3'],
  'VinFast': ['VF 5', 'VF 6', 'VF 7', 'VF 8', 'VF 9'],
  'Ford': ['Ranger', 'Everest', 'Territory', 'Explorer'],
  'Mercedes-Benz': ['C200', 'E300', 'GLC 300', 'GLA 200'],
  'BMW': ['320i', 'X3', 'X5', '520i'],
  'Tesla': ['Model 3', 'Model Y', 'Model S'],
  'Yamaha': ['Exciter', 'NVX', 'Janus'],
  'Suzuki': ['Swift', 'Ertiga', 'XL7', 'Raider'],
}

export function modelHint(brand: string): { label: string; placeholder: string } {
  const ex = BRAND_MODELS[brand]
  if (!ex) return { label: 'Model', placeholder: '' }
  return { label: 'Model', placeholder: `e.g. ${ex.slice(0, 3).join(', ')}` }
}
