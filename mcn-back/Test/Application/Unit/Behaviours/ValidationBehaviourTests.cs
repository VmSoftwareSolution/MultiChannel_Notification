namespace Test.Application.Unit.Behaviours
{
    using FluentValidation;
    using global::Application.Behaviours;
    using MediatR;
    using Microsoft.Extensions.DependencyInjection;
    using Test.Application._Fixtures;
    using ValidationException = global::Core.Exceptions.ValidationException;

    [Trait("Category", "Unit")]
    public class ValidationBehaviourTests
    {
        [Fact]
        public async Task Handle_ConSolicitudValida_LlegaAlHandler()
        {
            var mediator = BuildMediator();

            var result = await mediator.Send(new CreateAlertTestCommand("Recordatorio de cita"));

            result.Should().Be("Recordatorio de cita");
        }

        [Fact]
        public async Task Handle_ConSolicitudInvalida_LanzaValidationException()
        {
            var mediator = BuildMediator();

            var act = () => mediator.Send(new CreateAlertTestCommand(string.Empty));

            var exception = await act.Should().ThrowAsync<ValidationException>();
            exception.Which.Errors.Should().ContainKey(nameof(CreateAlertTestCommand.Name));
        }

        private static IMediator BuildMediator()
        {
            var services = new ServiceCollection();

            services.AddMediatR(config =>
            {
                config.RegisterServicesFromAssemblyContaining<CreateAlertTestCommand>();
                config.AddOpenBehavior(typeof(ValidationBehaviour<,>));
            });
            services.AddValidatorsFromAssemblyContaining<CreateAlertTestCommand>();

            return services.BuildServiceProvider().GetRequiredService<IMediator>();
        }
    }
}
