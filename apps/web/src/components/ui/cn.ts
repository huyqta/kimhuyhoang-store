import { twMerge, type ClassNameValue } from 'tailwind-merge'

/** Ghép class Tailwind; class truyền sau thắng class mặc định của component. */
export const cn = (...classes: ClassNameValue[]) => twMerge(...classes)
