import Link from "next/link";
export default function NotFound() { return <div className="py-20 text-center"><h1 className="text-3xl">Not found</h1><p className="my-3 text-mute">This page doesn&apos;t exist or isn&apos;t public.</p><Link href="/explore" className="btn">Explore MultiStore</Link></div>; }
