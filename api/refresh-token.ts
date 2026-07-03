interface VercelRequest {
  method: string;
}

interface VercelResponse {
  status: (code: number) => {
    json: (body: { error?: string; accessToken?: string }) => VercelResponse;
  };
}

declare const process: {
  env: Record<string, string | undefined>;
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Only allow GET requests
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) {
    return res.status(500).json({ error: 'Missing Vercel Environment Variables' });
  }

  try {
    // Talk directly to Google's server to trade the Master Key for a fresh 60-minute token
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      }),
    });

    const data = await response.json();

    if (data.error) {
      throw new Error(data.error_description || data.error);
    }

    // Send the fresh token securely back to your React app
    return res.status(200).json({ accessToken: data.access_token });
  } catch (error: unknown) {
    console.error('Failed to refresh token:', error);
    return res.status(500).json({ error: 'Failed to refresh token' });
  }
}