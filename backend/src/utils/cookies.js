/**
 * Builds cookie options for HTTP-only refresh tokens.
 * Uses SameSite=None + Secure in production so cross-origin frontends (e.g. Vercel -> Render)
 * can persist and rotate refresh cookies, while staying Lax on local HTTP development.
 */
const getRefreshCookieOptions = () => {
  const isProd = process.env.NODE_ENV === "production";
  const sameSite = process.env.COOKIE_SAME_SITE || (isProd ? "none" : "lax");
  const secure = sameSite === "none" ? true : isProd;

  return {
    httpOnly: true,
    secure,
    sameSite,
    path: "/api/v1/auth",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
};

module.exports = { getRefreshCookieOptions };
