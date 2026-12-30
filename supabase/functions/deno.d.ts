/** Il poco di Deno che usano le funzioni: basta per controllare i tipi senza installarlo. */
declare const Deno: {
  env: { get(nome: string): string | undefined }
  serve(gestore: (richiesta: Request) => Response | Promise<Response>): void
}
