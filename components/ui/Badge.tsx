import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors',
  {
    variants: {
      variant: {
        default:     'bg-gray-100 text-gray-700',
        critical:    'bg-red-100 text-red-800 ring-1 ring-red-200',
        recommended: 'bg-blue-100 text-blue-800 ring-1 ring-blue-200',
        polish:      'bg-gray-100 text-gray-600 ring-1 ring-gray-200',
        keyword:     'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
        success:     'bg-green-100 text-green-800 ring-1 ring-green-200',
        warning:     'bg-amber-100 text-amber-800 ring-1 ring-amber-200',
        destructive: 'bg-red-100 text-red-700 ring-1 ring-red-200',
        purple:      'bg-purple-100 text-purple-800 ring-1 ring-purple-200',
      },
    },
    defaultVariants: { variant: 'default' },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />
}
