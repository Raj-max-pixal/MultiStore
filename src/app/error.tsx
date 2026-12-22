"use client";
export default function Error({ reset }: { error: globalThis.Error; reset: () => void }) { return <div className="py-20 text-center"><h1 className="text-3xl">Something went wrong</h1><button className="btn mt-4" onClick={reset}>Try again</button></div>; }
