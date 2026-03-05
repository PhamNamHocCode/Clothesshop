import { Injectable } from "@nestjs/common";
import { PrismaService } from "@services/prisma/prisma.service";
import { IStatisticService } from "./statistic.service.interface";
import { StatisticFilterDto } from "@dto/statistic/statistic-filter.dto";
import { OrderStatus } from "generated/prisma/enums";

@Injectable()
export class StatisticService implements IStatisticService {
    constructor(private readonly prisma: PrismaService) { }

    // Only count revenue from DELIVERED orders
    async getRevenueStats(filter: StatisticFilterDto) {
        const where = this.buildDateFilter(filter);
        where.status = OrderStatus.DELIVERED;

        const result = await this.prisma.order.aggregate({
            where,
            _sum: { totalPrice: true },
            _count: { id: true },
            _avg: { totalPrice: true },
        });

        const totalRevenue = Number(result._sum.totalPrice ?? 0);
        const totalOrders = result._count.id;
        const averageOrderValue = Number(result._avg.totalPrice ?? 0);

        return {
            totalRevenue: Math.round(totalRevenue),
            totalDeliveredOrders: totalOrders,
            averageOrderValue: Math.round(averageOrderValue),
        };
    }

    async getOrderStats(filter: StatisticFilterDto) {
        const where = this.buildDateFilter(filter);

        const groupResult = await this.prisma.order.groupBy({
            by: ["status"],
            where,
            _count: { id: true },
        });

        // Build a plain { STATUS: count } map from the groupBy result
        const countByStatus: Record<string, number> = {};
        let totalOrders = 0;

        for (const row of groupResult) {
            countByStatus[row.status] = row._count.id;
            totalOrders += row._count.id;
        }

        return { totalOrders, countByStatus };
    }

    async getTopSellingProducts(filter: StatisticFilterDto) {
        const { limit = 10 } = filter;
        const where = this.buildDateFilter(filter);

        // Group by productName at DB level and sort by total quantity sold
        const result = await this.prisma.orderItem.groupBy({
            by: ["productName"],
            where: {
                order: { ...where, status: OrderStatus.DELIVERED },
            },
            _sum: { quantity: true },
            orderBy: { _sum: { quantity: "desc" } },
            take: limit,
        });

        return {
            topProducts: result.map((r) => ({
                productName: r.productName,
                totalQuantity: r._sum.quantity ?? 0,
            })),
        };
    }

    // Build a shared date range filter for createdAt used by all stats methods
    private buildDateFilter(filter: StatisticFilterDto) {
        const where: any = { isDeleted: false };

        if (filter.fromDate || filter.toDate) {
            where.createdAt = {};
            if (filter.fromDate) where.createdAt.gte = new Date(filter.fromDate);
            if (filter.toDate) where.createdAt.lte = new Date(filter.toDate);
        }

        return where;
    }
}
