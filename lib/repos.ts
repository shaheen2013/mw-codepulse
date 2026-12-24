// The GitHub repository of each product. A product that is not listed has no link.
// Add a line here when a repository is added to the scheduled run.
const REPOS: Record<string, string> = {
  PMS: "https://github.com/shaheen2013/pms-frontend",
  "Mobile app": "https://github.com/shaheen2013/pms-mobile-app",
};

export const repoUrl = (product: string): string | undefined => REPOS[product];
