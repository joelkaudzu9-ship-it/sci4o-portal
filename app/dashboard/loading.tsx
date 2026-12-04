import Sci4OLoader from "@/components/sci4o-loader";

export default function Loading() {
  return (
    <main className="page-loading" aria-label="Loading member dashboard">
      <Sci4OLoader label="Loading your member workspace…" />
    </main>
  );
}
