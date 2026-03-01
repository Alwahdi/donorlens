export default function TestColors() {
  return (
    <div className="min-h-screen bg-background p-8">
      <h1 className="text-4xl font-bold mb-8">Color Test Page</h1>

      <div className="space-y-4">
        <div className="p-4 border">
          <h2 className="text-2xl font-bold">
            No explicit classes (should inherit from @layer base)
          </h2>
          <p>This text should be navy from base layer</p>
          <input type="text" placeholder="Input without classes" className="border p-2" />
        </div>

        <div className="p-4 border text-foreground">
          <h2 className="text-2xl font-bold">With text-foreground class</h2>
          <p>This text should be navy from utility class</p>
          <input
            type="text"
            placeholder="Input with text-foreground"
            className="border p-2 text-foreground"
          />
        </div>

        <div className="p-4 bg-primary text-primary-foreground">
          <h2 className="text-2xl font-bold">Primary background (should be navy bg, white text)</h2>
          <p>This should have white text on navy background</p>
        </div>

        <div className="p-4 bg-secondary text-secondary-foreground">
          <h2 className="text-2xl font-bold">Secondary background</h2>
          <p>This should have navy text on light background</p>
        </div>
      </div>
    </div>
  );
}
