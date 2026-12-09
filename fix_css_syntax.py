with open('src/index.css', 'r') as f:
    content = f.read()

# Fix the periods to semicolons in the login section
lines = content.split('\n')
in_login_section = False
for i, line in enumerate(lines):
    if '.login-page {' in line:
        in_login_section = True
    if in_login_section and '/* ==========================================================================' in line and 'DASHBOARD' in line:
        in_login_section = False
    if in_login_section:
        # Fix periods to semicolons for CSS properties
        if line.strip().endswith('.'):
            lines[i] = line.rstrip('.') + ';'
        # Fix specific patterns
        line = lines[i]
        line = line.replace('flex.', 'flex;')
        line = line.replace('column.', 'column;')
        line = line.replace('var(--space-3).', 'var(--space-3);')
        line = line.replace('var(--space-1).', 'var(--space-1);')
        line = line.replace('var(--space-2).', 'var(--space-2);')
        line = line.replace('relative.', 'relative;')
        line = line.replace('center.', 'center;')
        line = line.replace('absolute.', 'absolute;')
        line = line.replace('auto.', 'auto;')
        line = line.replace('20px.', '20px;')
        line = line.replace('var(--duration-base).', 'var(--duration-base);')
        line = line.replace('var(--ease-fluid).', 'var(--ease-fluid);')
        line = line.replace('transform.', 'transform;')
        line = line.replace('scale(1.1).', 'scale(1.1);')
        line = line.replace('24px.', '24px;')
        line = line.replace('calc(var(--space-3) + 24px).', 'calc(var(--space-3) + 24px);')
        line = line.replace('var(--color-border).', 'var(--color-border);')
        line = line.replace('var(--color-bg-elevated).', 'var(--color-bg-elevated);')
        line = line.replace('var(--color-text).', 'var(--color-text);')
        line = line.replace('var(--text-sm).', 'var(--text-sm);')
        line = line.replace('44px.', '44px;')
        line = line.replace('var(--duration-fast).', 'var(--duration-fast);')
        line = line.replace('var(--ease-fluid).', 'var(--ease-fluid);')
        line = line.replace('var(--duration-base).', 'var(--duration-base);')
        line = line.replace('var(--color-accent).', 'var(--color-accent);')
        line = line.replace('var(--color-accent-soft).', 'var(--color-accent-soft);')
        line = line.replace('none.', 'none;')
        line = line.replace('transparent.', 'transparent;')
        line = line.replace('48px.', '48px;')
        line = line.replace('var(--space-2).', 'var(--space-2);')
        line = line.replace('var(--radius-sm).', 'var(--radius-sm);')
        line = line.replace('var(--color-accent-strong).', 'var(--color-accent-strong);')
        line = line.replace('background: var(--color-accent-soft).', 'background: var(--color-accent-soft);')
        line = line.replace('outline: 2px solid var(--color-accent).', 'outline: 2px solid var(--color-accent);')
        line = line.replace('outline-offset: 2px.', 'outline-offset: 2px;')
        line = line.replace('20px.', '20px;')
        line = line.replace('width: 100%.', 'width: 100%;')
        line = line.replace('padding: var(--space-3) var(--space-4).', 'padding: var(--space-3) var(--space-4);')
        line = line.replace('border-radius: var(--radius-md).', 'border-radius: var(--radius-md);')
        line = line.replace('border: 1px solid var(--color-accent-strong).', 'border: 1px solid var(--color-accent-strong);')
        line = line.replace('background: var(--color-accent).', 'background: var(--color-accent);')
        line = line.replace('color: var(--color-on-accent).', 'color: var(--color-on-accent);')
        line = line.replace('font-weight: 700.', 'font-weight: 700;')
        line = line.replace('font-size: var(--text-sm).', 'font-size: var(--text-sm);')
        line = line.replace('text-decoration: none.', 'text-decoration: none;')
        line = line.replace('box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.35), var(--shadow-xs).', 'box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.35), var(--shadow-xs);')
        line = line.replace('background: var(--color-accent-strong).', 'background: var(--color-accent-strong);')
        line = line.replace('transform: translateY(-1px).', 'transform: translateY(-1px);')
        line = line.replace('transform: scale(0.98).', 'transform: scale(0.98);')
        line = line.replace('opacity: 0.7.', 'opacity: 0.7;')
        line = line.replace('cursor: not-allowed.', 'cursor: not-allowed;')
        line = line.replace('transform: none.', 'transform: none;')
        line = line.replace('18px.', '18px;')
        line = line.replace('var(--space-4).', 'var(--space-4);')
        line = line.replace('var(--text-xs).', 'var(--text-xs);')
        line = line.replace('var(--color-accent-strong).', 'var(--color-accent-strong);')
        line = line.replace('font: inherit.', 'font: inherit;')
        line = line.replace('font-weight: 700.', 'font-weight: 700;')
        line = line.replace('text-decoration: underline.', 'text-decoration: underline;')
        line = line.replace('color: var(--color-accent).', 'color: var(--color-accent);')
        line = line.replace('1px.', '1px;')
        line = line.replace('1px.', '1px;')
        line = line.replace('padding: 0.', 'padding: 0;')
        line = line.replace('overflow: hidden.', 'overflow: hidden;')
        line = line.replace('clip-path: inset(50%).', 'clip-path: inset(50%);')
        line = line.replace('white-space: nowrap.', 'white-space: nowrap;')
        line = line.replace('border: 0.', 'border: 0;')
        lines[i] = line

with open('src/index.css', 'w') as f:
    f.write('\n'.join(lines))
print("Fixed!")