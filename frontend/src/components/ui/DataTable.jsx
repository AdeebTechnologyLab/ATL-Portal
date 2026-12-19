import { motion } from 'framer-motion';

const DataTable = ({
    columns,
    data,
    onRowClick,
    emptyMessage = 'No data available',
    isLoading = false,
}) => {
    if (isLoading) {
        return (
            <div className="bg-white dark:bg-[#1a1f2e] rounded-2xl border border-gray-100 dark:border-white/10 overflow-hidden">
                <div className="p-8 space-y-4">
                    {[1, 2, 3, 4, 5].map((i) => (
                        <div key={i} className="flex items-center gap-4">
                            <div className="skeleton h-10 w-10 rounded-lg" />
                            <div className="flex-1 space-y-2">
                                <div className="skeleton h-4 rounded w-3/4" />
                                <div className="skeleton h-3 rounded w-1/2" />
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    if (!data || data.length === 0) {
        return (
            <div className="bg-white dark:bg-[#1a1f2e] rounded-2xl border border-gray-100 dark:border-white/10 p-6 sm:p-12 text-center">
                <p className="text-gray-500 dark:text-gray-400">{emptyMessage}</p>
            </div>
        );
    }

    return (
        <div className="bg-white dark:bg-[#1a1f2e] rounded-2xl border border-gray-100 dark:border-white/10 overflow-hidden">
            <div className="w-full overflow-x-auto overscroll-x-contain">
                <table className="w-full min-w-max">
                    <thead>
                        <tr className="bg-gray-50/80 dark:bg-white/5 border-b border-gray-100 dark:border-white/10">
                            {columns.map((column, index) => (
                                <th
                                    key={index}
                                    className={`px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider ${column.headerClassName || ''}`}
                                >
                                    {column.header}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50 dark:divide-white/5">
                        {data.map((row, rowIndex) => (
                            <motion.tr
                                key={row.id || rowIndex}
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: Math.min(rowIndex, 12) * 0.04, duration: 0.3 }}
                                onClick={() => onRowClick && onRowClick(row)}
                                className={`hover:bg-gray-50/70 dark:hover:bg-white/5 transition-colors ${onRowClick ? 'cursor-pointer' : ''
                                    }`}
                            >
                                {columns.map((column, colIndex) => (
                                    <td key={colIndex} className={`px-6 py-4 whitespace-nowrap ${column.className || ''}`}>
                                        {column.render ? column.render(row) : row[column.accessor]}
                                    </td>
                                ))}
                            </motion.tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default DataTable;


