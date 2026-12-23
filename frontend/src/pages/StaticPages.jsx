export default function StaticPage({ title }) {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <h1 className="text-3xl font-bold mb-3">{title}</h1>
      <p className="text-slate-600 text-sm leading-relaxed">
        Configure or customize your {title.toLowerCase()} content for MedCore Surgical here.
      </p>
    </div>
  );
}
