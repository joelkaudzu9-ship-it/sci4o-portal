import Sci4OLoader from "@/components/sci4o-loader";

export default function Loading() {
  return (
    <main className="page-loading" aria-label="Loading administration">
      <Sci4OLoader label="Opening the secure admin workspace…" />
    </main>
  );
}
