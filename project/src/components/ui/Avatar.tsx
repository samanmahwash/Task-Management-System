import { initials, avatarColor, cn } from '../../lib/utils';

interface AvatarProps {
  name: string;
  url?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const sizeMap = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-14 w-14 text-lg',
};

export default function Avatar({ name, url, size = 'md', className }: AvatarProps) {
  if (url) {
    return (
      <img
        src={url}
        alt={name}
        className={cn('rounded-full object-cover ring-2 ring-white dark:ring-slate-800', sizeMap[size], className)}
      />
    );
  }
  return (
    <div
      className={cn(
        'flex items-center justify-center rounded-full font-semibold text-white ring-2 ring-white dark:ring-slate-800',
        avatarColor(name || '?'),
        sizeMap[size],
        className
      )}
    >
      {initials(name || '?')}
    </div>
  );
}
