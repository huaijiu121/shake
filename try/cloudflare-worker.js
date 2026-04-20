export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    
    if (url.pathname === '/' || url.pathname === '/v1/chat/completions') {
      const deepseekUrl = 'https://api.deepseek.com/v1/chat/completions';
      
      const headers = new Headers();
      headers.set('Content-Type', 'application/json');
      
      const authHeader = request.headers.get('Authorization');
      if (authHeader) {
        headers.set('Authorization', authHeader);
      }

      const newRequest = new Request(deepseekUrl, {
        method: 'POST',
        headers: headers,
        body: request.body,
        cf: {
          cacheEverything: false
        }
      });

      try {
        const response = await fetch(newRequest);
        
        const responseHeaders = new Headers();
        responseHeaders.set('Access-Control-Allow-Origin', '*');
        responseHeaders.set('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
        responseHeaders.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        responseHeaders.set('Content-Type', 'application/json');

        return new Response(response.body, {
          status: response.status,
          headers: responseHeaders
        });
      } catch (err) {
        return new Response(JSON.stringify({ 
          error: { 
            message: 'Proxy error: ' + err.message,
            type: 'proxy_error'
          } 
        }), {
          status: 502,
          headers: {
            'Access-Control-Allow-Origin': '*',
            'Content-Type': 'application/json'
          }
        });
      }
    }

    return new Response(JSON.stringify({ 
      error: { 
        message: 'Not found',
        type: 'not_found'
      } 
    }), {
      status: 404,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Content-Type': 'application/json'
      }
    });
  }
};
