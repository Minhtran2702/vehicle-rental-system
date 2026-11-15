/// Tên dòng xe ví dụ theo từng hãng, hiện gợi ý ở ô Model khi chọn hãng.
const brandModels = <String, List<String>>{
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
};

/// (nhãn, gợi ý nằm trong ô) cho ô Model theo tên hãng.
(String, String) modelHint(String? brand) {
  final ex = brandModels[brand];
  if (ex == null) return ('Model', '');
  return ('Model', 'e.g. ${ex.take(3).join(', ')}');
}
