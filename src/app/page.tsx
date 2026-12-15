import Link from "next/link";

const steps = [
  {
    title: "10 μέρες γνωριμία",
    text: "Χαλαρά τρεξίματα με βάδισμα όποτε το χρειαστείς. Μαθαίνουμε πώς ανταποκρίνεται το σώμα σου, χωρίς πίεση.",
  },
  {
    title: "Ένα πλάνο στα μέτρα σου",
    text: "Τρέξιμο και περπάτημα σε διαστήματα, με χρόνο και αίσθηση, όχι με ρυθμούς. Από 30 δευτερόλεπτα μέχρι 30 λεπτά συνεχόμενα.",
  },
  {
    title: "Προσαρμόζεται σε σένα",
    text: "Αν μια εβδομάδα δεν βγήκε, το πλάνο κάνει ένα βήμα πίσω. Αν πας καλά, προχωράει. Πάντα σου λέμε γιατί.",
  },
];

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-16 px-6 py-20">
      <header className="flex flex-col gap-6">
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-muted-foreground">Anasa</p>
        <h1 className="text-4xl font-semibold leading-tight sm:text-5xl">
          Τρέξιμο για όσους ξεκινούν.
          <br />
          <span className="text-primary">Με ανάσα.</span>
        </h1>
        <p className="max-w-xl text-lg text-muted-foreground">
          Ένας προπονητής στο κινητό σου για αρχάριους και για όσους επιστρέφουν. Χωρίς αγώνες, χωρίς ενοχές,
          με πλάνο που αλλάζει όταν το χρειάζεσαι.
        </p>
        <div className="flex gap-4">
          <Link href="/signup" className="rounded-full bg-primary px-6 py-3 font-medium text-primary-foreground">Ξεκίνα δωρεάν</Link>
          <Link href="/login" className="px-2 py-3 text-muted-foreground underline">Σύνδεση</Link>
        </div>
      </header>

      <ol className="grid gap-8 sm:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.title} className="flex flex-col gap-2">
            <span className="text-sm text-muted-foreground">0{i + 1}</span>
            <h2 className="font-medium">{s.title}</h2>
            <p className="text-sm text-muted-foreground">{s.text}</p>
          </li>
        ))}
      </ol>

      <footer className="text-xs text-muted-foreground">
        Πριν ξεκινήσεις οποιοδήποτε πρόγραμμα άσκησης, συμβουλέψου τον γιατρό σου.
      </footer>
    </main>
  );
}
