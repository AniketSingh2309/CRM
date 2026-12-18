import { avatarColor, initials } from "@/lib/utils";

export function Avatar({
  name,
  email,
  image,
  color = 5,
  size = 24,
  title,
}: {
  name?: string | null;
  email?: string | null;
  image?: string | null;
  color?: number;
  size?: number;
  title?: string;
}) {
  if (image) {
    // eslint-disable-next-line @next/next/no-img-element
    return (
      <img
        src={image}
        alt={name || email || ""}
        title={title || name || email || ""}
        width={size}
        height={size}
        className="rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      title={title || name || email || ""}
      className="inline-flex items-center justify-center rounded-full font-medium text-white"
      style={{
        width: size,
        height: size,
        background: avatarColor(color),
        fontSize: size * 0.4,
      }}
    >
      {initials(name, email)}
    </span>
  );
}
