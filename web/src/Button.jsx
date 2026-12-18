export function Button({ className = "", ...props }) {
  const classes = className ? `primary ${className}` : "primary";
  return <button data-slot="button" className={classes} {...props} />;
}
