'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function MiniMeActivationProfessionalsRedirect() {
  const router = useRouter();

  useEffect(() => {
    // Replace legacy route with the correct handover step.
    router.replace('/professionals/mini-them-activation');
  }, [router]);

  return null;
}
