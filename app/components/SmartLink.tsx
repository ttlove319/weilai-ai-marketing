'use client';

import { ReactNode } from 'react';

type Props = {
  href: string;
  children: ReactNode;
  className?: string;
  [key: string]: any;
};

export default function SmartLink({ href, children, className, ...rest }: Props) {
  return (
    <a href={href} className={className} {...rest}>
      {children}
    </a>
  );
}