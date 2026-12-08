export function ErrorAlert({ message }: Readonly<{ message: string }>) {
  return (
    <p role="alert" className="border-l-4 border-accent pl-3 text-sm font-medium">
      {message}
    </p>
  )
}
