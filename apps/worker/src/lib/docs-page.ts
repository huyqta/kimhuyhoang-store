// Trang tài liệu API (Swagger UI). Chạy cùng origin với app, dưới phiên Admin, nên file lấy từ
// CDN được ghim phiên bản kèm SRI. Đổi phiên bản thì phải tính lại hai mã băm.
export const DOCS_PATH = '/docs'

const CDN = 'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.36.0'
const SCRIPT = {
  url: `${CDN}/swagger-ui-bundle.js`,
  integrity: 'sha384-fUpRgC19yPykTqzdrUbdAg8NTiu16NEKf9U12J+IJWCg8/1mEI8f2+PEIz60Wyd+',
}
const STYLE = {
  url: `${CDN}/swagger-ui.css`,
  integrity: 'sha384-z/AtSaOHGn5MJ5auAHXUypohywlIWLBZo1jeGmhdpVIbCnFhxAH92cwdV41oyINc',
}

// Đổi một ký tự là phải tính lại mã băm trong CSP (docs.test.ts kiểm tra).
const INIT = "SwaggerUIBundle({url:'openapi.json',dom_id:'#swagger-ui',validatorUrl:null})"
const INIT_HASH = 'sha256-bdZyP8mjHVMij2qjjILljPB9xX0DwuahO04Vjsy4Ikk='

export const DOCS_HTML = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tài liệu API</title>
<link rel="stylesheet" href="${STYLE.url}" integrity="${STYLE.integrity}" crossorigin="anonymous">
</head>
<body>
<div id="swagger-ui"></div>
<script src="${SCRIPT.url}" integrity="${SCRIPT.integrity}" crossorigin="anonymous"></script>
<script>${INIT}</script>
</body>
</html>
`

export const DOCS_CSP = {
  defaultSrc: ["'none'"],
  scriptSrc: [SCRIPT.url, `'${INIT_HASH}'`],
  // Swagger UI gắn style trực tiếp vào phần tử.
  styleSrc: [STYLE.url, "'unsafe-inline'"],
  imgSrc: ['data:'],
  connectSrc: ["'self'"],
  baseUri: ["'none'"],
  formAction: ["'none'"],
  frameAncestors: ["'none'"],
}
