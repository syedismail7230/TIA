'use client';

import React from 'react';

export default function RootTemplate({ children }: { children: React.ReactNode }) {
  return <div className="tia-page-transition">{children}</div>;
}
