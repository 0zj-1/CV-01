// Forward the original URL, headers and body so same-origin admin checks still apply.
export default {
  fetch(request, env) {
    return env.PORTFOLIO.fetch(request);
  },
};
