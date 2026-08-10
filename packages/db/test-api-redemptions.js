const http = require('http');

const loginData = JSON.stringify({
  email: 'merchant1@ragavia.com',
  password: 'MerchantPassword123!'
});

const postOptions = {
  hostname: 'localhost',
  port: 3000,
  path: '/api/v1/auth/login',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': loginData.length
  }
};

const req = http.request(postOptions, (res) => {
  let body = '';
  res.on('data', (chunk) => body += chunk);
  res.on('end', () => {
    try {
      const auth = JSON.parse(body);
      if (!auth.accessToken) {
        console.error("Login failed:", body);
        return;
      }
      console.log("Login successful. Fetching redemptions...");
      fetchRedemptions(auth.accessToken);
    } catch (e) {
      console.error("Parse login response failed:", e, body);
    }
  });
});

req.on('error', (e) => {
  console.error("HTTP request error:", e);
});

req.write(loginData);
req.end();

function fetchRedemptions(token) {
  const getOptions = {
    hostname: 'localhost',
    port: 3000,
    path: '/api/v1/merchants/redemptions',
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  };

  const req2 = http.request(getOptions, (res) => {
    let body = '';
    res.on('data', (chunk) => body += chunk);
    res.on('end', () => {
      console.log("STATUS CODE:", res.statusCode);
      console.log("RESPONSE BODY:", body);
    });
  });

  req2.on('error', (e) => {
    console.error("Fetch redemptions request error:", e);
  });

  req2.end();
}
