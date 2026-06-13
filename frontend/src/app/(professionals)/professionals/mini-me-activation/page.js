'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function MiniMeActivationProfessionalsRedirect() {
  const router = useRouter();

  useEffect(() => {
    // This route exists because some flows currently redirect users here:
    // `/professionals/mini-me-activation` should behave the same as
    // `/professionals/mini-them-activation`.
    router.replace('/professionals/mini-them-activation');
  }, [router]);

  return null;
}
