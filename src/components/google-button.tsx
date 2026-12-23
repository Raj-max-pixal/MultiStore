/** A plain link so the browser leaves the app for Google. */
export function GoogleButton({ next }: { next: string }) {
  return (<>
    <a href={`/api/auth/google?next=${encodeURIComponent(next)}`} className="btn-ghost !min-h-11 w-full gap-3">
      <svg aria-hidden viewBox="0 0 48 48" className="size-5">
        <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
        <path fill="#4285F4" d="M47 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.9c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7.3-10.2 7.3-17.5z" />
        <path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C1 16.500 0 20.100 0 24s1 7.5 2.600 10.8l7.9-6.200z" />
        <path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.600-5.900c-2.100 1.4-4.900 2.3-8.300 2.3-6.300 0-11.600-4.200-13.500-10l-7.900 6.2C6.500 42.600 14.600 48 24 48z" />
      </svg>
      Continue with Google
    </a>
    <p className="my-4 text-center text-xs text-mute">or use email</p>
  </>);
}
