/**
 * Data table with a scroll wrapper, optional screen-reader caption and an
 * inline empty state.
 *
 * @param {{
 *   columns: Array<{
 *     key: string,
 *     header: import('react').ReactNode,
 *     render?: (row: any) => import('react').ReactNode,
 *     align?: 'start'|'center'|'end',
 *   }>,
 *   rows: Array<any>,
 *   getRowKey?: (row: any, index: number) => string|number,
 *   caption?: string,
 *   emptyMessage?: string,
 *   className?: string,
 * }} props
 */
export default function Table({
  columns,
  rows,
  getRowKey,
  caption,
  emptyMessage = 'لا توجد بيانات لعرضها.',
  className = '',
}) {
  const hasRows = rows.length > 0;

  return (
    <div className={`table-wrap ${className}`.trim()}>
      <table className="table">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} scope="col" data-align={column.align}>
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {hasRows ? (
            rows.map((row, index) => (
              <tr key={getRowKey ? getRowKey(row, index) : index}>
                {columns.map((column) => (
                  <td key={column.key} data-align={column.align}>
                    {column.render ? column.render(row) : row[column.key]}
                  </td>
                ))}
              </tr>
            ))
          ) : (
            <tr className="table__empty">
              <td colSpan={columns.length}>{emptyMessage}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
