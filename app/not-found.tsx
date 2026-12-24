import Link from "next/link";

export default function NotFound() {
  return (
    <div className="card empty">
      <h1>Page not found</h1>
      <p>This page or developer does not exist.</p>
      <p>
        <Link className="button" href="/">
          Go to the report
        </Link>
      </p>
    </div>
  );
}
