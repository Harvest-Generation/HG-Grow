export async function sendWhatsAppMessageDirect(phone: string, templateName: string, payload: any) {
  const token = process.env.WHATSAPP_ACCESS_TOKEN
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID

  if (!token || !phoneId) {
    console.warn('WhatsApp not configured')
    return { wa_message_id: 'mock-id-' + Date.now() }
  }

  const res = await fetch(`https://graph.facebook.com/v19.0/${phoneId}/messages`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: phone,
      type: 'template',
      template: {
        name: templateName,
        language: { code: 'en_US' },
        components: [
          {
            type: 'body',
            parameters: Object.keys(payload).map(key => ({
              type: 'text',
              text: payload[key]
            }))
          }
        ]
      }
    })
  })

  const data = await res.json()
  if (!res.ok) throw new Error(data.error?.message || 'WhatsApp API error')
  return { wa_message_id: data.messages?.[0]?.id }
}
