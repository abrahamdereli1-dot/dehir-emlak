import { api } from './portfolio'

// Leave space for multipart overhead below the default Vercel request limit.
async function compress(file) {
  const image = await createImageBitmap(file).catch(() => {
    throw new Error('Fotoğraf açılamadı. JPG, PNG veya WebP seçin.')
  })
  try {
    if (image.width * image.height > 32000000) throw new Error('En fazla 32 MP fotoğraf seçin.')
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 1920 / Math.max(image.width, image.height))
    canvas.width = Math.max(1, Math.round(image.width * scale))
    canvas.height = Math.max(1, Math.round(image.height * scale))
    const context = canvas.getContext('2d')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    for (const quality of [0.9, 0.75, 0.6]) {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
      if (blob && blob.size <= 4000000) return blob
    }
    throw new Error('Fotoğraf küçültülemedi. Daha küçük bir dosya seçin.')
  } finally {
    image.close()
  }
}

export async function uploadPhotos(photos, progress) {
  const order = []
  const count = photos.filter((p) => !p.id).length
  let current = 0
  for (const photo of photos) {
    if (photo.id) {
      order.push(photo.id)
      continue
    }
    progress('Yükleniyor · ' + ++current + '/' + count)
    const form = new FormData()
    form.append('photo', await compress(photo.file), 'photo.jpg')
    const uploaded = await api('admin/uploads', 'POST', form)
    order.push(uploaded.id)
  }
  progress('Kaydediliyor…')
  return order
}
