import { Module } from "@nestjs/common";
import { PayOS } from "@payos/node";
import { PaymentController } from "@controllers/payment.controller.js";
import { PaymentService } from "@services/payment/payment.service.js";
import { PrismaModule } from "@modules/prisma/prisma.module.js";
import { PAYMENT_SERVICE } from "@common/constant/service.interface.constant";

@Module({
    imports: [PrismaModule],
    controllers: [PaymentController],
    providers: [
        {
            provide: "PAYOS_CLIENT",
            useFactory: () =>
                new PayOS({
                    clientId: process.env.PAYOS_CLIENT_ID || "",
                    apiKey: process.env.PAYOS_API_KEY || "",
                    checksumKey: process.env.PAYOS_CHECKSUM_KEY || "",
                }),
        },
        {
            provide: PAYMENT_SERVICE,
            useClass: PaymentService,
        },
    ],
    exports: [PAYMENT_SERVICE],
})
export class PaymentModule { }