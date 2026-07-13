export async function postJson(url, body) {
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json'
      },
      body: JSON.stringify(body)
    });

    if (response.ok || response.status < 500) {
      return response.json();
    }
  } catch {
    // Browser-only deployments can continue through local preparation fallbacks.
  }

  return null;
}
