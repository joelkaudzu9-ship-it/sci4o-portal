import Sci4OLoader from "@/components/sci4o-loader";

export default function Loading() {
  return (
    <main className="page-loading" aria-label="Loading page">
      <Sci4OLoader label="Getting things ready…" />
    </main>
  );
}
