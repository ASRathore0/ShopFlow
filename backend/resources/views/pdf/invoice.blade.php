<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Invoice #{{ $billNo }}</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        body {
            font-family: DejaVu Sans, sans-serif;
            font-size: 11px;
            color: #1e293b;
            background: #ffffff;
            padding: 28px 32px;
        }
        .header {
            border-bottom: 2px solid #0f172a;
            padding-bottom: 14px;
            margin-bottom: 18px;
        }
        .header-table {
            width: 100%;
            border-collapse: collapse;
        }
        .shop-name {
            font-size: 20px;
            font-weight: bold;
            color: #0f172a;
            letter-spacing: 0.5px;
        }
        .shop-tagline {
            font-size: 10px;
            color: #475569;
            margin-top: 2px;
        }
        .shop-contact {
            font-size: 9.5px;
            color: #64748b;
            margin-top: 4px;
            line-height: 1.4;
        }
        .invoice-title {
            text-align: right;
            font-size: 18px;
            font-weight: bold;
            color: #0f172a;
            letter-spacing: 1px;
        }
        .invoice-meta {
            text-align: right;
            font-size: 10px;
            color: #475569;
            margin-top: 4px;
            line-height: 1.5;
        }
        .status-badge {
            display: inline-block;
            padding: 2px 8px;
            border-radius: 4px;
            font-size: 9px;
            font-weight: bold;
            text-transform: uppercase;
            margin-top: 4px;
        }
        .status-paid {
            background: #dcfce7;
            color: #166534;
        }
        .status-due {
            background: #fee2e2;
            color: #991b1b;
        }
        .info-grid {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 18px;
            background: #f8fafc;
            border: 1px solid #e2e8f0;
        }
        .info-grid td {
            padding: 10px 12px;
            vertical-align: top;
            width: 50%;
        }
        .info-label {
            font-size: 9px;
            font-weight: bold;
            color: #64748b;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-bottom: 3px;
        }
        .info-value {
            font-size: 11px;
            color: #0f172a;
            line-height: 1.45;
        }
        .items-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 16px;
        }
        .items-table th {
            background: #0f172a;
            color: #ffffff;
            font-size: 9.5px;
            text-transform: uppercase;
            letter-spacing: 0.4px;
            padding: 8px 10px;
            text-align: left;
        }
        .items-table th.num,
        .items-table td.num {
            text-align: right;
        }
        .items-table th.ctr,
        .items-table td.ctr {
            text-align: center;
        }
        .items-table td {
            padding: 8px 10px;
            border-bottom: 1px solid #e2e8f0;
            font-size: 10.5px;
        }
        .items-table tr:nth-child(even) td {
            background: #f8fafc;
        }
        .variant {
            font-size: 9px;
            color: #64748b;
        }
        .summary-wrap {
            width: 100%;
            border-collapse: collapse;
            margin-top: 6px;
        }
        .summary-table {
            width: 240px;
            margin-left: auto;
            border-collapse: collapse;
        }
        .summary-table td {
            padding: 5px 8px;
            font-size: 10.5px;
        }
        .summary-table .label {
            color: #475569;
        }
        .summary-table .amount {
            text-align: right;
            font-weight: bold;
            color: #0f172a;
        }
        .summary-table .grand-total td {
            border-top: 2px solid #0f172a;
            border-bottom: 2px solid #0f172a;
            background: #f1f5f9;
            font-size: 12.5px;
            font-weight: bold;
            padding: 7px 8px;
            color: #0f172a;
        }
        .summary-table .due-row td {
            color: #b91c1c;
            font-weight: bold;
        }
        .footer {
            margin-top: 28px;
            border-top: 1px solid #cbd5e1;
            padding-top: 12px;
            font-size: 9.5px;
            color: #475569;
            line-height: 1.5;
        }
        .footer-thanks {
            margin-top: 14px;
            text-align: center;
            font-size: 10px;
            color: #0f172a;
            font-weight: bold;
        }
        .powered {
            margin-top: 4px;
            text-align: center;
            font-size: 8.5px;
            color: #94a3b8;
        }
    </style>
</head>
<body>
    @php
        $dateStr = $order->created_at ? $order->created_at->format('d/m/Y h:i A') : date('d/m/Y');
        $subtotal = (float) ($order->subtotal ?: $order->total_amount);
        $discount = (float) ($order->discount_amount ?: 0);
        $tax = (float) ($order->tax_amount ?: 0);
        $total = (float) $order->total_amount;
        $due = (float) ($order->due_amount ?: 0);
        $isDue = $due > 0 || $order->payment_status === 'due' || $order->payment_method === 'due';
        $paid = (float) ($order->received_amount ?: ($isDue ? 0 : $total));
        $payMethodLabel = match ($order->payment_method) {
            'partial', 'split' => 'PARTIAL (Cash: ₹' . number_format((float) ($order->split_cash_amount ?: 0), 0) . ' + UPI: ₹' . number_format((float) ($order->split_upi_amount ?: 0), 0) . ')',
            'due' => 'CREDIT / DUE',
            default => strtoupper($order->payment_method ?: 'CASH'),
        };
    @endphp

    <div class="header">
        <table class="header-table">
            <tr>
                <td style="width: 60%; vertical-align: top;">
                    <div class="shop-name">{{ strtoupper($shop->name) }}</div>
                    @if(!empty($tagline))
                        <div class="shop-tagline">{{ $tagline }}</div>
                    @endif
                    <div class="shop-contact">
                        @if(!empty($shop->address)){{ $shop->address }}<br>@endif
                        @if(!empty($shop->phone))Phone: {{ $shop->phone }}@endif
                        @if(!empty($shop->phone) && !empty($shop->email)) &nbsp;|&nbsp; @endif
                        @if(!empty($shop->email))Email: {{ $shop->email }}@endif
                    </div>
                </td>
                <td style="width: 40%; vertical-align: top;">
                    <div class="invoice-title">TAX INVOICE / BILL</div>
                    <div class="invoice-meta">
                        <strong>Invoice No.:</strong> #{{ $billNo }}<br>
                        <strong>Date:</strong> {{ $dateStr }}<br>
                        <span class="status-badge {{ $isDue && $due > 0 ? 'status-due' : 'status-paid' }}">
                            {{ $isDue && $due > 0 ? 'DUE PENDING' : strtoupper($order->payment_status ?: 'PAID') }}
                        </span>
                    </div>
                </td>
            </tr>
        </table>
    </div>

    <table class="info-grid">
        <tr>
            <td>
                <div class="info-label">Billed To</div>
                <div class="info-value">
                    <strong>{{ $order->customer_name ?: 'Valued Customer' }}</strong><br>
                    @if(!empty($order->customer_phone))Phone: {{ $order->customer_phone }}<br>@endif
                    @if(!empty($order->customer_address)){{ $order->customer_address }}@endif
                </div>
            </td>
            <td>
                <div class="info-label">Payment Details</div>
                <div class="info-value">
                    <strong>Mode:</strong> {{ $payMethodLabel }}<br>
                    <strong>Status:</strong> {{ ucfirst($order->payment_status ?: 'paid') }}
                    @if(!empty($order->due_date) && $due > 0)
                        <br><strong>Due Date:</strong> {{ \Carbon\Carbon::parse($order->due_date)->format('d/m/Y') }}
                    @endif
                </div>
            </td>
        </tr>
    </table>

    <table class="items-table">
        <thead>
            <tr>
                <th class="ctr" style="width: 34px;">#</th>
                <th>Item Description</th>
                <th class="ctr" style="width: 55px;">Qty</th>
                <th class="num" style="width: 90px;">Rate (₹)</th>
                <th class="num" style="width: 100px;">Amount (₹)</th>
            </tr>
        </thead>
        <tbody>
            @forelse($order->items as $idx => $item)
                @php
                    $name = $item->item_name ?: ($item->product ? $item->product->name : 'Item');
                    $qty = $item->quantity ?: 1;
                    $rate = (float) ($item->unit_price ?: 0);
                    $lineTotal = (float) ($item->total_price ?: ($rate * $qty));
                @endphp
                <tr>
                    <td class="ctr">{{ $idx + 1 }}</td>
                    <td>
                        {{ $name }}
                        @if(!empty($item->variant_name))
                            <div class="variant">{{ $item->variant_name }}</div>
                        @endif
                    </td>
                    <td class="ctr">{{ $qty }}</td>
                    <td class="num">{{ number_format($rate, 2) }}</td>
                    <td class="num">{{ number_format($lineTotal, 2) }}</td>
                </tr>
            @empty
                <tr>
                    <td class="ctr">1</td>
                    <td>Retail Purchase</td>
                    <td class="ctr">1</td>
                    <td class="num">{{ number_format($total, 2) }}</td>
                    <td class="num">{{ number_format($total, 2) }}</td>
                </tr>
            @endforelse
        </tbody>
    </table>

    <table class="summary-wrap">
        <tr>
            <td style="vertical-align: bottom; font-size: 9.5px; color: #64748b;">
                @if(!empty($order->notes))
                    <strong>Notes:</strong> {{ $order->notes }}
                @endif
            </td>
            <td style="width: 250px; vertical-align: top;">
                <table class="summary-table">
                    <tr>
                        <td class="label">Subtotal</td>
                        <td class="amount">₹{{ number_format($subtotal, 2) }}</td>
                    </tr>
                    @if($discount > 0)
                        <tr>
                            <td class="label">Discount</td>
                            <td class="amount">- ₹{{ number_format($discount, 2) }}</td>
                        </tr>
                    @endif
                    @if($tax > 0)
                        <tr>
                            <td class="label">Tax</td>
                            <td class="amount">+ ₹{{ number_format($tax, 2) }}</td>
                        </tr>
                    @endif
                    <tr class="grand-total">
                        <td>GRAND TOTAL</td>
                        <td style="text-align: right;">₹{{ number_format($total, 2) }}</td>
                    </tr>
                    <tr>
                        <td class="label">Amount Paid</td>
                        <td class="amount">₹{{ number_format($paid, 2) }}</td>
                    </tr>
                    @if($isDue && $due > 0)
                        <tr class="due-row">
                            <td>Balance Due</td>
                            <td style="text-align: right;">₹{{ number_format($due, 2) }}</td>
                        </tr>
                    @endif
                </table>
            </td>
        </tr>
    </table>

    <div class="footer">
        <strong>Terms &amp; Policy:</strong> {{ $terms }}
        <div class="footer-thanks">Thank you for shopping with {{ $shop->name }}!</div>
        <div class="powered">Official Digital Invoice &bull; Powered by ShopsFlow</div>
    </div>
</body>
</html>
